import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { listCarousel, listGallery, readContent, sortGallery } from "./cms";
import { normalizeContent } from "./defaults";
import type { GalleryCategory, GalleryItem, MediaRef } from "./types";

/**
 * Cached reads for public pages. Admin saves call updateTag("content"/"gallery")
 * for instant updates; the "site" cache life (see next.config.ts) also refreshes
 * every few minutes so files added directly in Google Drive appear on their own.
 */
export async function getContent() {
  "use cache";
  cacheTag("content");
  try {
    const content = await readContent();
    cacheLife("site");
    return content;
  } catch (e) {
    console.error("Failed to read content — serving defaults briefly", e);
    cacheLife("seconds");
    return normalizeContent({});
  }
}

export async function getGallery(): Promise<{ items: GalleryItem[]; categories: GalleryCategory[] }> {
  "use cache";
  cacheTag("gallery");
  try {
    const [{ items, categories }, content] = await Promise.all([listGallery(), getContent()]);
    cacheLife("site");
    return { items: sortGallery(items, content.gallery.sort), categories };
  } catch (e) {
    console.error("Failed to list gallery", e);
    cacheLife("seconds");
    return { items: [], categories: [] };
  }
}

/** Photos in the Drive "Home carousel" folder (refreshes with the gallery). */
export async function getCarousel(): Promise<MediaRef[]> {
  "use cache";
  cacheTag("gallery");
  try {
    const files = await listCarousel();
    cacheLife("site");
    return files.map((f) => ({ id: f.id, w: f.w, h: f.h, mime: f.mime }));
  } catch (e) {
    console.error("Failed to list the home carousel", e);
    cacheLife("seconds");
    return [];
  }
}
