import "server-only";
import { createReadStream } from "node:fs";
import { mkdir, readFile, rename, rm, stat, writeFile, appendFile } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { randomBytes } from "node:crypto";
import type { DownloadResult, FilePatch, Store, StoreFile, UploadInit } from "./types";

/**
 * A local, single-process stand-in for Google Drive. Used for development, demos
 * and automated tests when no Google credentials are configured.
 * Layout: DATA_DIR/index.json (metadata) + DATA_DIR/blobs/<id> (bytes).
 */
type Node = Omit<StoreFile, "parents"> & { parent: string | null };
type Index = { root: string; nodes: Record<string, Node> };

const FOLDER = "application/vnd.google-apps.folder";

export class LocalStore implements Store {
  readonly kind = "local" as const;
  private dir: string;
  private index: Index | null = null;
  private queue: Promise<unknown> = Promise.resolve();

  constructor(dir: string) {
    this.dir = dir;
  }

  private get indexPath() {
    return path.join(this.dir, "index.json");
  }
  private blob(id: string) {
    return path.join(this.dir, "blobs", id);
  }

  /** Serialise all index mutations so concurrent requests can't clobber each other. */
  private lock<T>(fn: () => Promise<T>): Promise<T> {
    const next = this.queue.then(fn, fn);
    this.queue = next.catch(() => undefined);
    return next;
  }

  private async load(): Promise<Index> {
    // Always re-read: the seed script or another process may have changed it.
    try {
      const raw = await readFile(this.indexPath, "utf8");
      this.index = JSON.parse(raw) as Index;
    } catch {
      if (!this.index) {
        await mkdir(path.join(this.dir, "blobs"), { recursive: true });
        const now = new Date().toISOString();
        const root = newId();
        await this.save({
          root,
          nodes: {
            [root]: node(root, "Through My Iris — Website", FOLDER, null, now),
          },
        });
      }
    }
    return this.index!;
  }

  private async save(idx: Index) {
    this.index = idx;
    await writeAtomic(this.indexPath, JSON.stringify(this.index));
  }

  private toFile(n: Node): StoreFile {
    const { parent, ...rest } = n;
    return { ...rest, parents: parent ? [parent] : [] };
  }

  async rootId() {
    return (await this.load()).root;
  }

  async get(id: string) {
    const idx = await this.load();
    const n = idx.nodes[id];
    return n ? this.toFile(n) : null;
  }

  async list(parentId: string, opts?: { folders?: boolean }) {
    const idx = await this.load();
    return Object.values(idx.nodes)
      .filter((n) => n.parent === parentId)
      .filter((n) => (opts?.folders === undefined ? true : n.isFolder === opts.folders))
      .sort((a, b) => b.createdTime.localeCompare(a.createdTime))
      .map((n) => this.toFile(n));
  }

  async findChild(parentId: string, name: string, folder?: boolean) {
    const items = await this.list(parentId, folder === undefined ? undefined : { folders: folder });
    return items.find((f) => f.name === name) ?? null;
  }

  createFolder(parentId: string, name: string) {
    return this.lock(async () => {
      const idx = await this.load();
      const id = newId();
      idx.nodes[id] = node(id, name, FOLDER, parentId, new Date().toISOString());
      await this.save(idx);
      return this.toFile(idx.nodes[id]);
    });
  }

  async readText(id: string) {
    return readFile(this.blob(id), "utf8");
  }

  writeText(parentId: string, name: string, text: string, id?: string) {
    return this.lock(async () => {
      const idx = await this.load();
      const now = new Date().toISOString();
      const fileId = id && idx.nodes[id] ? id : newId();
      await mkdir(path.join(this.dir, "blobs"), { recursive: true });
      // Whole or not at all: a page being read at this moment must never see half a JSON file.
      await writeAtomic(this.blob(fileId), text);
      const existing = idx.nodes[fileId];
      idx.nodes[fileId] = {
        ...(existing ?? node(fileId, name, "application/json", parentId, now)),
        size: Buffer.byteLength(text),
        modifiedTime: now,
      };
      await this.save(idx);
      return this.toFile(idx.nodes[fileId]);
    });
  }

  update(id: string, patch: FilePatch) {
    return this.lock(async () => {
      const idx = await this.load();
      const n = idx.nodes[id];
      if (!n) throw new Error("Not found");
      if (patch.name !== undefined) n.name = patch.name;
      if (patch.description !== undefined) n.description = patch.description;
      if (patch.moveTo) n.parent = patch.moveTo;
      if (patch.appProperties) {
        for (const [k, v] of Object.entries(patch.appProperties)) {
          if (v === null) delete n.appProperties[k];
          else n.appProperties[k] = v;
        }
      }
      n.modifiedTime = new Date().toISOString();
      await this.save(idx);
      return this.toFile(n);
    });
  }

  remove(id: string) {
    return this.lock(async () => {
      const idx = await this.load();
      const doomed = [id];
      // Collect descendants.
      for (let i = 0; i < doomed.length; i++) {
        for (const n of Object.values(idx.nodes)) if (n.parent === doomed[i]) doomed.push(n.id);
      }
      for (const d of doomed) {
        delete idx.nodes[d];
        await rm(this.blob(d), { force: true });
      }
      await this.save(idx);
    });
  }

  async download(id: string, range?: string | null): Promise<DownloadResult> {
    const idx = await this.load();
    const n = idx.nodes[id];
    if (!n || n.isFolder) return { status: 404, headers: new Headers(), body: null };
    const file = this.blob(id);
    const size = (await stat(file)).size;
    const headers = new Headers({ "content-type": n.mimeType, "accept-ranges": "bytes" });
    const m = range?.match(/bytes=(\d*)-(\d*)/);
    if (m && (m[1] || m[2])) {
      let start = m[1] ? parseInt(m[1], 10) : size - parseInt(m[2], 10);
      let end = m[1] && m[2] ? parseInt(m[2], 10) : size - 1;
      start = Math.max(0, start);
      end = Math.min(size - 1, end);
      if (start > end) {
        headers.set("content-range", `bytes */${size}`);
        return { status: 416, headers, body: null };
      }
      headers.set("content-range", `bytes ${start}-${end}/${size}`);
      headers.set("content-length", String(end - start + 1));
      return { status: 206, headers, body: toWeb(createReadStream(file, { start, end })) };
    }
    headers.set("content-length", String(size));
    return { status: 200, headers, body: toWeb(createReadStream(file)) };
  }

  async beginUpload(init: UploadInit) {
    const id = newId();
    await mkdir(path.join(this.dir, "uploads"), { recursive: true });
    await writeFile(path.join(this.dir, "uploads", id), "");
    return JSON.stringify({ id, ...init });
  }

  async uploadChunk(session: string, chunk: Uint8Array, start: number, total: number) {
    const s = JSON.parse(session) as UploadInit & { id: string };
    const tmp = path.join(this.dir, "uploads", s.id);
    const current = (await stat(tmp)).size;
    if (current !== start) throw new Error(`Out-of-order chunk (expected ${current}, got ${start})`);
    await appendFile(tmp, chunk);
    if (start + chunk.byteLength < total) return { done: false };
    return this.lock(async () => {
      const idx = await this.load();
      await replaceFile(tmp, this.blob(s.id));
      const n = node(s.id, s.name, s.mimeType, s.parentId, new Date().toISOString());
      n.size = total;
      n.description = s.description ?? "";
      n.appProperties = { ...(s.appProperties ?? {}) };
      n.width = Number(n.appProperties.w) || 0;
      n.height = Number(n.appProperties.h) || 0;
      idx.nodes[s.id] = n;
      await this.save(idx);
      return { done: true, file: this.toFile(n) };
    });
  }
}

function newId() {
  return "l" + randomBytes(12).toString("base64url");
}

function node(id: string, name: string, mimeType: string, parent: string | null, now: string): Node {
  return {
    id,
    name,
    mimeType,
    isFolder: mimeType === FOLDER,
    size: 0,
    createdTime: now,
    modifiedTime: now,
    description: "",
    appProperties: {},
    parent,
    width: 0,
    height: 0,
  };
}

function toWeb(s: NodeJS.ReadableStream): ReadableStream<Uint8Array> {
  return Readable.toWeb(s as Readable) as unknown as ReadableStream<Uint8Array>;
}

/**
 * Moves `from` over `to` in one step. On Windows that fails with EPERM/EBUSY/EACCES while
 * another request has `to` open for reading (reads take no lock), so it is tried again briefly.
 */
async function replaceFile(from: string, to: string) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await rename(from, to);
    } catch (e) {
      const code = (e as NodeJS.ErrnoException).code;
      if (attempt >= 20 || !(code === "EPERM" || code === "EBUSY" || code === "EACCES")) throw e;
      await new Promise((r) => setTimeout(r, 15 + attempt * 10));
    }
  }
}

/** Writes a file so readers see the old bytes or the new ones, never a part. */
async function writeAtomic(file: string, data: string) {
  const tmp = file + "." + randomBytes(4).toString("hex") + ".tmp";
  await writeFile(tmp, data);
  await replaceFile(tmp, file);
}
