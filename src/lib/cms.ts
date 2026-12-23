import "server-only";
import { randomUUID } from "node:crypto";
import { normalizeContent } from "./defaults";
import { getStore, type StoreFile } from "./store";
import type { Content, Enquiry, GalleryCategory, GalleryItem, MediaFile } from "./types";

/**
 * Folder layout inside the CMS root folder (in Google Drive or the local store):
 *
 *   content.json      – all site text & settings
 *   auth.json         – admin credentials (hashed)
 *   Gallery/<Category>/…  – portfolio images & videos (sub-folders are categories)
 *   Home carousel/    – photos for the home page slideshow (used until slides are picked in the admin)
 *   Media/            – images & videos used around the site (hero, portraits…)
 *   Enquiries/        – one JSON file per contact-form submission
 */
const NAMES = {
  content: "content.json",
  auth: "auth.json",
  gallery: "Gallery",
  media: "Media",
  carousel: "Home carousel",
  enquiries: "Enquiries",
} as const;

export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"];
export const VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime"];
export const isMediaType = (m: string) => IMAGE_TYPES.includes(m) || VIDEO_TYPES.includes(m);

type Folders = { root: string; gallery: string; media: string; enquiries: string; carousel: string };
/** Per store: connecting Google Drive swaps the store, and its folders are different ones. */
const foldersByStore = new WeakMap<object, Promise<Folders>>();

export function folders(): Promise<Folders> {
  const store = getStore();
  let foldersPromise = foldersByStore.get(store);
  if (!foldersPromise) {
    foldersPromise = (async () => {
      const root = await store.rootId();
      const ensure = async (name: string) =>
        (await store.findChild(root, name, true)) ?? (await store.createFolder(root, name));
      const [gallery, media, enquiries, carousel] = await Promise.all([
        ensure(NAMES.gallery),
        ensure(NAMES.media),
        ensure(NAMES.enquiries),
        ensure(NAMES.carousel),
      ]);
      return { root, gallery: gallery.id, media: media.id, enquiries: enquiries.id, carousel: carousel.id };
    })().catch((e) => {
      foldersByStore.delete(store);
      throw e;
    });
    foldersByStore.set(store, foldersPromise);
  }
  return foldersPromise;
}

// ------------------------------------------------------------------ content ---

export async function readContent(): Promise<Content> {
  const store = getStore();
  const { root } = await folders();
  const file = await store.findChild(root, NAMES.content, false);
  if (!file) return normalizeContent({});
  try {
    return normalizeContent(JSON.parse(await store.readText(file.id)));
  } catch (e) {
    console.error("content.json is not valid JSON — falling back to defaults", e);
    return normalizeContent({});
  }
}

export async function writeContent(content: Content) {
  const store = getStore();
  const { root } = await folders();
  const clean = normalizeContent(content);
  const existing = await store.findChild(root, NAMES.content, false);
  await store.writeText(root, NAMES.content, JSON.stringify(clean, null, 2), existing?.id);
  return clean;
}

// ------------------------------------------------------------------ gallery ---

function toItem(f: StoreFile, category: { id: string; name: string }): GalleryItem {
  return {
    id: f.id,
    w: f.width || 1600,
    h: f.height || 1067,
    mime: f.mimeType,
    caption: f.description,
    category: category.name,
    categoryId: category.id,
    featured: f.appProperties.featured === "1",
    createdTime: f.createdTime,
    name: f.name,
  };
}

export async function listGallery(): Promise<{ items: GalleryItem[]; categories: GalleryCategory[] }> {
  const store = getStore();
  const { gallery } = await folders();
  const entries = await store.list(gallery);
  const subfolders = entries.filter((f) => f.isFolder).sort((a, b) => a.name.localeCompare(b.name));
  const loose = entries.filter((f) => !f.isFolder && isMediaType(f.mimeType));
  const items: GalleryItem[] = loose.map((f) => toItem(f, { id: gallery, name: "" }));
  const categories: GalleryCategory[] = [];
  const lists = await Promise.all(subfolders.map((c) => store.list(c.id, { folders: false })));
  subfolders.forEach((c, i) => {
    const files = lists[i].filter((f) => isMediaType(f.mimeType));
    categories.push({ id: c.id, name: c.name, count: files.length });
    items.push(...files.map((f) => toItem(f, c)));
  });
  return { items, categories };
}

export function sortGallery(items: GalleryItem[], sort: Content["gallery"]["sort"]) {
  const copy = [...items];
  if (sort === "name") copy.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  else if (sort === "oldest") copy.sort((a, b) => a.createdTime.localeCompare(b.createdTime));
  else copy.sort((a, b) => b.createdTime.localeCompare(a.createdTime));
  return copy;
}

export async function createCategory(name: string) {
  const { gallery } = await folders();
  const store = getStore();
  const existing = await store.findChild(gallery, name, true);
  return existing ?? (await store.createFolder(gallery, name));
}

export async function renameCategory(id: string, name: string) {
  await assertInside(id, "gallery");
  return getStore().update(id, { name });
}

export async function deleteCategory(id: string) {
  const { gallery } = await folders();
  if (id === gallery) throw new Error("Cannot delete the gallery root");
  await assertInside(id, "gallery");
  await getStore().remove(id);
}

export async function updateGalleryItem(
  id: string,
  patch: { caption?: string; featured?: boolean; categoryId?: string },
) {
  await assertInside(id, "gallery");
  if (patch.categoryId) await assertInside(patch.categoryId, "gallery", true);
  return getStore().update(id, {
    description: patch.caption,
    appProperties: patch.featured === undefined ? undefined : { featured: patch.featured ? "1" : null },
    moveTo: patch.categoryId,
  });
}

// -------------------------------------------------------------------- media ---

export async function listMedia(): Promise<MediaFile[]> {
  const { media } = await folders();
  const files = await getStore().list(media, { folders: false });
  return files
    .filter((f) => isMediaType(f.mimeType))
    .map((f) => ({
      id: f.id,
      name: f.name,
      mime: f.mimeType,
      w: f.width || 1600,
      h: f.height || 1067,
      size: f.size,
      createdTime: f.createdTime,
    }));
}

/** Photos in the "Home carousel" folder, in name order (name them 1.jpg, 2.jpg… to set the order). */
export async function listCarousel(): Promise<MediaFile[]> {
  const { carousel } = await folders();
  const files = await getStore().list(carousel, { folders: false });
  return files
    .filter((f) => isMediaType(f.mimeType))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
    .map((f) => ({ id: f.id, name: f.name, mime: f.mimeType, w: f.width || 1600, h: f.height || 1067, size: f.size, createdTime: f.createdTime }));
}

export async function deleteFile(id: string) {
  await assertInside(id, "any");
  await getStore().remove(id);
  allowCache.delete(id);
}

/** Resolve an upload destination: "media", "gallery" or a gallery category id. */
export async function resolveUploadTarget(target: string) {
  const f = await folders();
  if (target === "media") return f.media;
  if (target === "gallery") return f.gallery;
  await assertInside(target, "gallery", true);
  return target;
}

// -------------------------------------------------------- access control ---

const allowCache = new Map<string, { ok: boolean; at: number }>();

/**
 * Is `id` a file inside Gallery/, Media/ or Home carousel/? Only such files may be served
 * publicly — never content.json, auth.json or enquiries.
 */
export async function isPublicMedia(id: string): Promise<boolean> {
  const hit = allowCache.get(id);
  if (hit && Date.now() - hit.at < (hit.ok ? 3_600_000 : 60_000)) return hit.ok;
  let ok = false;
  try {
    ok = await isInside(id, "any");
  } catch {
    ok = false;
  }
  if (allowCache.size > 5000) allowCache.clear();
  allowCache.set(id, { ok, at: Date.now() });
  return ok;
}

async function isInside(id: string, scope: "gallery" | "media" | "any", allowSelf = false): Promise<boolean> {
  if (!/^[\w-]{10,100}$/.test(id)) return false;
  const f = await folders();
  const targets = scope === "gallery" ? [f.gallery] : scope === "media" ? [f.media] : [f.gallery, f.media, f.carousel];
  if (allowSelf && targets.includes(id)) return true;
  const store = getStore();
  let current = await store.get(id);
  for (let depth = 0; current && depth < 4; depth++) {
    const parent = current.parents[0];
    if (!parent) return false;
    if (targets.includes(parent)) return true;
    if (parent === f.root) return false;
    current = await store.get(parent);
  }
  return false;
}

async function assertInside(id: string, scope: "gallery" | "media" | "any", allowSelf = false) {
  if (!(await isInside(id, scope, allowSelf))) throw new Error("File is not managed by this site");
}

// ---------------------------------------------------------------- enquiries ---

export async function saveEnquiry(data: Omit<Enquiry, "id" | "createdAt" | "status">): Promise<Enquiry> {
  const { enquiries } = await folders();
  const createdAt = new Date().toISOString();
  const enquiry: Enquiry = { ...data, id: randomUUID(), createdAt, status: "new" };
  const fileName = `${createdAt.replace(/[:.]/g, "-")}_${slug(data.name)}.json`;
  await getStore().writeText(enquiries, fileName, JSON.stringify(enquiry, null, 2));
  return enquiry;
}

export async function listEnquiries(): Promise<(Enquiry & { fileId: string })[]> {
  const { enquiries } = await folders();
  const store = getStore();
  const files = (await store.list(enquiries, { folders: false })).filter((f) => f.name.endsWith(".json"));
  const results = await Promise.all(
    files.map(async (f) => {
      try {
        return { ...(JSON.parse(await store.readText(f.id)) as Enquiry), fileId: f.id };
      } catch {
        return null;
      }
    }),
  );
  return results
    .filter((x): x is Enquiry & { fileId: string } => x !== null)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

async function enquiryFile(fileId: string) {
  const { enquiries } = await folders();
  const file = await getStore().get(fileId);
  if (!file || file.parents[0] !== enquiries) throw new Error("Enquiry not found");
  return file;
}

export async function setEnquiryStatus(fileId: string, status: Enquiry["status"]) {
  const file = await enquiryFile(fileId);
  const store = getStore();
  const data = JSON.parse(await store.readText(file.id)) as Enquiry;
  data.status = status;
  await store.writeText(file.parents[0], file.name, JSON.stringify(data, null, 2), file.id);
}

export async function deleteEnquiry(fileId: string) {
  await enquiryFile(fileId);
  await getStore().remove(fileId);
}

// --------------------------------------------------------------------- auth ---

export type AuthRecord = { email: string; passwordHash: string; updatedAt: string };

export async function readAuth(): Promise<AuthRecord | null> {
  const { root } = await folders();
  const store = getStore();
  const file = await store.findChild(root, NAMES.auth, false);
  if (!file) return null;
  try {
    return JSON.parse(await store.readText(file.id)) as AuthRecord;
  } catch {
    return null;
  }
}

export async function writeAuth(record: AuthRecord) {
  const { root } = await folders();
  const store = getStore();
  const file = await store.findChild(root, NAMES.auth, false);
  await store.writeText(root, NAMES.auth, JSON.stringify(record, null, 2), file?.id);
}

function slug(s: string) {
  return (
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 40) || "enquiry"
  );
}
