import "server-only";
import site from "@/content/site.json";
import gallery from "@/content/gallery.json";
import { normalizeContent } from "./defaults";
import type { Content, GalleryCategory, GalleryItem, MediaRef } from "./types";

/** Site text and photo list, read from src/content when the site is built. */
const content = normalizeContent(site as unknown as Partial<Content>);

export async function getContent(): Promise<Content> {
  return content;
}

export async function getGallery(): Promise<{ items: GalleryItem[]; categories: GalleryCategory[] }> {
  return { items: gallery.items, categories: gallery.categories };
}

export async function getCarousel(): Promise<MediaRef[]> {
  return gallery.carousel;
}
