import { rm } from "node:fs/promises";

/** The test server regenerated pages from `.test-data`: drop them so the next `next start` renders the real store. */
export default async function teardown() {
  await rm(".next/server/route-cache", { recursive: true, force: true });
}
