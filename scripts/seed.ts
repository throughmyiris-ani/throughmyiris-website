/**
 * Seeds the CMS (local store, or Google Drive when credentials are set) with
 * demo content: categories, gallery photos and page imagery. Placeholder photos
 * are colour images from picsum.photos (Unsplash licence) — replace
 * them with real work from /admin.
 *
 *   npm run seed            # add demo content
 *   npm run seed -- --reset # (local store only) wipe .data first
 */
import { rm } from "node:fs/promises";
import path from "node:path";
import { getStore } from "@/lib/store";
import { createCategory, folders, writeContent, readContent, listGallery, updateGalleryItem } from "@/lib/cms";
import type { MediaRef } from "@/lib/types";

const GALLERY: Record<string, number[]> = {
  Weddings: [1011, 64, 1027, 177, 338, 433, 1005, 91, 349, 22],
  "Pre-wedding": [1012, 65, 1035, 1036, 1039, 1043, 129, 1047],
  Portraits: [1062, 1025, 237, 1074, 1084, 669, 823, 996],
  Celebrations: [1080, 292, 225, 431, 365, 399, 1060, 1059],
  Candid: [1015, 1016, 1018, 1019, 1021, 1041, 1044, 1050],
};
const SIZES: [number, number][] = [
  [1800, 1200],
  [1200, 1800],
  [1600, 1067],
  [1200, 1500],
  [1500, 1500],
  [1800, 1200],
  [1200, 1600],
];

async function download(id: number, w: number, h: number): Promise<Uint8Array | null> {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(`https://picsum.photos/id/${id}/${w}/${h}.jpg`, { redirect: "follow" });
      if (res.ok) return new Uint8Array(await res.arrayBuffer());
      if (res.status === 404) return null;
    } catch {
      /* retry */
    }
    await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
  }
  return null;
}

async function upload(parentId: string, name: string, bytes: Uint8Array, w: number, h: number, caption = "") {
  const store = getStore();
  const session = await store.beginUpload({
    parentId,
    name,
    mimeType: "image/jpeg",
    size: bytes.byteLength,
    appProperties: { w: String(w), h: String(h) },
    description: caption,
  });
  const CHUNK = 4 * 1024 * 1024;
  let result: Awaited<ReturnType<typeof store.uploadChunk>> = { done: false };
  for (let start = 0; start < bytes.byteLength; start += CHUNK) {
    result = await store.uploadChunk(session, bytes.subarray(start, start + CHUNK), start, bytes.byteLength);
  }
  if (!result.file) throw new Error("upload did not complete");
  return { id: result.file.id, w, h, mime: "image/jpeg" } satisfies MediaRef;
}

async function media(id: number, w: number, h: number, name: string): Promise<MediaRef | null> {
  const bytes = await download(id, w, h);
  if (!bytes) return null;
  const { media } = await folders();
  return upload(media, name, bytes, w, h);
}

async function main() {
  if (process.argv.includes("--reset")) {
    if (getStore().kind !== "local") throw new Error("--reset only works with the local store");
    await rm(process.env.DATA_DIR || path.join(process.cwd(), ".data"), { recursive: true, force: true });
    console.log("Local store wiped.");
  }

  const existing = await listGallery();
  if (existing.items.length && !process.argv.includes("--force")) {
    console.log(`Gallery already has ${existing.items.length} items — skipping (use --force to add more).`);
    return;
  }

  console.log(`Seeding ${getStore().kind} store…`);
  let n = 0;
  for (const [category, ids] of Object.entries(GALLERY)) {
    const folder = await createCategory(category);
    for (const id of ids) {
      const [w, h] = SIZES[n++ % SIZES.length];
      const bytes = await download(id, w, h);
      if (!bytes) {
        console.warn(`  skip picsum #${id}`);
        continue;
      }
      await upload(folder.id, `${category.toLowerCase().replace(/\W+/g, "-")}-${id}.jpg`, bytes, w, h, "");
      process.stdout.write(".");
    }
  }
  console.log("\nGallery uploaded.");

  // Mark a handful as featured for the home page reel.
  const { items } = await listGallery();
  for (const item of items.filter((_, i) => i % 3 === 0).slice(0, 14)) await updateGalleryItem(item.id, { featured: true });

  // Page imagery.
  const pick = async (pairs: [number, number, number, string][]) =>
    (await Promise.all(pairs.map(([id, w, h, name]) => media(id, w, h, name)))).filter(Boolean) as MediaRef[];

  const hero = await pick([
    [1011, 2400, 1500, "hero-1.jpg"],
    [1036, 2400, 1500, "hero-2.jpg"],
    [1015, 2400, 1500, "hero-3.jpg"],
  ]);
  const people = await pick([
    [1005, 1200, 1500, "founder.jpg"],
    [1027, 1200, 1500, "partner.jpg"],
  ]);
  const team = await pick([
    [338, 1200, 1600, "team-1.jpg"],
    [64, 1200, 1600, "team-2.jpg"],
    [91, 1200, 1600, "team-3.jpg"],
    [1062, 1200, 1600, "team-4.jpg"],
  ]);
  const services = await pick([
    [1012, 1600, 1600, "service-weddings.jpg"],
    [1039, 1600, 1600, "service-prewedding.jpg"],
    [669, 1600, 1600, "service-portraits.jpg"],
    [1080, 1600, 1600, "service-celebrations.jpg"],
  ]);
  const extra = await pick([
    [1043, 1600, 2000, "about-teaser.jpg"],
    [1018, 2400, 1400, "cta.jpg"],
    [433, 1400, 1750, "about-hero.jpg"],
    [65, 1200, 1500, "testimonial-1.jpg"],
    [177, 1200, 1500, "testimonial-2.jpg"],
    [22, 1200, 1500, "testimonial-3.jpg"],
  ]);

  const content = await readContent();
  content.home.hero.media = hero;
  content.home.services.items = content.home.services.items.map((s, i) => ({ ...s, image: services[i] ?? null }));
  content.home.about.image = extra[0] ?? null;
  content.home.cta.image = extra[1] ?? null;
  content.about.hero.image = extra[2] ?? null;
  content.about.people = content.about.people.map((p, i) => ({ ...p, photo: people[i] ?? null }));
  content.team.members = content.team.members.map((m, i) => ({ ...m, photo: team[i] ?? null }));
  content.testimonials.items = content.testimonials.items.map((t, i) => ({ ...t, photo: extra[3 + i] ?? null }));
  await writeContent(content);
  console.log("Content written. Done.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
