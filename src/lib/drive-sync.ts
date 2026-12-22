import "server-only";
import { folders } from "./cms";
import { getStore, localStore, type Store, type StoreFile } from "./store";
import { writeConnection } from "./store/connection";

/**
 * Setting up a newly connected Google Drive, and copying what the site already holds in local
 * storage (.data/) into it, so nothing is lost when switching to Drive:
 *
 *   Through My Iris — Website/
 *   ├── content.json  auth.json
 *   ├── Gallery/<one folder per gallery filter>/photos…
 *   ├── Media/        hero slides, portraits, videos…
 *   └── Enquiries/
 */

const CHUNK = 8 * 1024 * 1024; // Drive wants chunks in multiples of 256 KiB; 8 MiB = 32 of them.

export type LocalSummary = { files: number; photos: number; categories: string[] };

/** What the local store holds (for "copy to Drive" in the admin). */
export async function localSummary(): Promise<LocalSummary> {
  const src = localStore();
  const root = await src.rootId();
  let files = 0;
  let photos = 0;
  const categories: string[] = [];
  const walk = async (id: string, depth: number, inGallery: boolean) => {
    for (const f of await src.list(id)) {
      if (f.isFolder) {
        if (inGallery && depth === 2) categories.push(f.name);
        await walk(f.id, depth + 1, inGallery || (depth === 1 && f.name === "Gallery"));
      } else {
        files++;
        if (inGallery) photos++;
      }
    }
  };
  await walk(root, 1, false);
  return { files, photos, categories: categories.sort((a, b) => a.localeCompare(b)) };
}

/**
 * Makes sure the connected Drive has the site's folders. When its Gallery has no category
 * folders yet, it gets the ones the site already uses, so every gallery filter has a folder
 * to drop photos into.
 */
export async function ensureStructure() {
  const store = getStore();
  if (store.kind !== "drive") return;
  const f = await folders();
  const existing = await store.list(f.gallery, { folders: true });
  if (existing.length) return;
  const { categories } = await localSummary().catch(() => ({ categories: [] as string[] }));
  for (const name of categories) await store.createFolder(f.gallery, name);
}

export type Progress =
  | { type: "start"; total: number }
  | { type: "file"; done: number; total: number; name: string; skipped: boolean }
  | { type: "done"; copied: number; skipped: number };

const running = globalThis as typeof globalThis & { __tmiMigrating?: boolean };

/**
 * Copies every folder and file from local storage into the connected Drive.
 * Safe to run again: files already copied (tagged with their local id) are skipped, so an
 * interrupted copy just continues. content.json is rewritten so its photo references point
 * at the new Drive files.
 */
export async function copyLocalToDrive(onProgress: (p: Progress) => void) {
  const dest = getStore();
  if (dest.kind !== "drive") throw new Error("Connect Google Drive first.");
  if (running.__tmiMigrating) throw new Error("A copy is already running.");
  running.__tmiMigrating = true;
  try {
    const src = localStore();
    const srcRoot = await src.rootId();
    const destFolders = await folders();

    // 1. Folders (matched by name, so existing Drive folders are reused) and the file list.
    const idMap = new Map<string, string>();
    const jobs: { file: StoreFile; destParent: string }[] = [];
    let contentFile: StoreFile | null = null;
    let authFile: StoreFile | null = null;
    const walk = async (srcId: string, destId: string) => {
      for (const f of await src.list(srcId)) {
        if (f.isFolder) {
          const d = (await dest.findChild(destId, f.name, true)) ?? (await dest.createFolder(destId, f.name));
          idMap.set(f.id, d.id);
          await walk(f.id, d.id);
        } else if (srcId === srcRoot && f.name === "content.json") contentFile = f;
        else if (srcId === srcRoot && f.name === "auth.json") authFile = f;
        else if (srcId === srcRoot && f.name.endsWith(".tmp")) continue;
        else jobs.push({ file: f, destParent: destId });
      }
    };
    await walk(srcRoot, destFolders.root);

    // Oldest first, so "newest first" ordering on the site stays the same in Drive.
    jobs.sort((a, b) => a.file.createdTime.localeCompare(b.file.createdTime));
    const total = jobs.length + (contentFile ? 1 : 0) + (authFile ? 1 : 0);
    onProgress({ type: "start", total });

    // 2. Files.
    const already = new Map<string, Map<string, string>>(); // dest folder → (local id → drive id)
    const copiedIn = async (folderId: string) => {
      let m = already.get(folderId);
      if (!m) {
        m = new Map();
        for (const f of await dest.list(folderId, { folders: false })) if (f.appProperties.srcId) m.set(f.appProperties.srcId, f.id);
        already.set(folderId, m);
      }
      return m;
    };
    let done = 0;
    let copied = 0;
    let skipped = 0;
    for (const { file, destParent } of jobs) {
      const existingId = (await copiedIn(destParent)).get(file.id);
      if (existingId) {
        idMap.set(file.id, existingId);
        skipped++;
      } else if (file.size > 0) {
        idMap.set(file.id, await copyFile(src, dest, file, destParent));
        copied++;
      }
      onProgress({ type: "file", done: ++done, total, name: file.name, skipped: Boolean(existingId) });
    }

    // 3. Site text & settings, with photo references switched to the Drive copies.
    if (contentFile) {
      const content = remapIds(JSON.parse(await src.readText((contentFile as StoreFile).id)), idMap);
      const existing = await dest.findChild(destFolders.root, "content.json", false);
      await dest.writeText(destFolders.root, "content.json", JSON.stringify(content, null, 2), existing?.id);
      copied++;
      onProgress({ type: "file", done: ++done, total, name: "content.json", skipped: false });
    }
    // 4. Admin login (only when the local site has one: a changed password moves with the site).
    if (authFile) {
      const existing = await dest.findChild(destFolders.root, "auth.json", false);
      await dest.writeText(destFolders.root, "auth.json", await src.readText((authFile as StoreFile).id), existing?.id);
      copied++;
      onProgress({ type: "file", done: ++done, total, name: "auth.json", skipped: false });
    }

    await writeConnection({ migratedAt: new Date().toISOString() }).catch(() => undefined);
    onProgress({ type: "done", copied, skipped });
  } finally {
    running.__tmiMigrating = false;
  }
}

/** Streams one file from the local store into Drive with a resumable upload. Returns the Drive id. */
async function copyFile(src: Store, dest: Store, file: StoreFile, parentId: string) {
  const appProperties: Record<string, string> = { ...file.appProperties, srcId: file.id };
  if (file.width && file.height) {
    appProperties.w ??= String(file.width);
    appProperties.h ??= String(file.height);
  }
  const session = await dest.beginUpload({
    parentId,
    name: file.name,
    mimeType: file.mimeType,
    size: file.size,
    appProperties,
    description: file.description || undefined,
  });
  const dl = await src.download(file.id);
  if (!dl.body) throw new Error(`Could not read ${file.name} from local storage`);
  const reader = dl.body.getReader();
  let buffer = new Uint8Array(0);
  let sent = 0;
  let result: { done: boolean; file?: StoreFile } = { done: false };
  for (;;) {
    const { value, done } = await reader.read();
    if (value) {
      const merged = new Uint8Array(buffer.byteLength + value.byteLength);
      merged.set(buffer);
      merged.set(value, buffer.byteLength);
      buffer = merged;
    }
    while (buffer.byteLength >= CHUNK && sent + CHUNK < file.size) {
      result = await dest.uploadChunk(session, buffer.subarray(0, CHUNK), sent, file.size);
      sent += CHUNK;
      buffer = buffer.slice(CHUNK);
    }
    if (done) break;
  }
  if (buffer.byteLength) result = await dest.uploadChunk(session, buffer, sent, file.size);
  if (!result.done || !result.file) throw new Error(`Upload of ${file.name} did not complete`);
  return result.file.id;
}

/** Replaces every string that is a local file id with the matching Drive id. */
function remapIds(value: unknown, map: Map<string, string>): unknown {
  if (typeof value === "string") return map.get(value) ?? value;
  if (Array.isArray(value)) return value.map((v) => remapIds(v, map));
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, remapIds(v, map)]));
  }
  return value;
}
