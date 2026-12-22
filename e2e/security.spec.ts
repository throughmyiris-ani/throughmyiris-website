import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

test.describe("API security", () => {
  test("admin upload API requires a session", async ({ request }) => {
    const res = await request.post("/api/admin/upload", { data: { name: "x.jpg", mime: "image/jpeg", size: 10, target: "media" } });
    expect(res.status()).toBe(401);
    const put = await request.put("/api/admin/upload?token=abc&start=0", { data: "xx" });
    expect(put.status()).toBe(401);
  });

  test("media route never serves private files", async ({ request }) => {
    const index = JSON.parse(readFileSync(".test-data/index.json", "utf8")) as { nodes: Record<string, { name: string; isFolder: boolean }> };
    const content = Object.values(index.nodes).find((n) => n.name === "content.json") as unknown as { id: string };
    expect(content).toBeTruthy();
    expect((await request.get(`/api/media/${content.id}`)).status()).toBe(404);
    expect((await request.get("/api/media/does-not-exist-123")).status()).toBe(404);
    expect((await request.get("/api/media/..%2F..%2Fpackage.json")).status()).toBe(404);
  });

  test("media route supports range requests and long caching", async ({ request }) => {
    const { items } = await (await request.get("/api/gallery?offset=0&limit=1")).json();
    const res = await request.get(`/api/media/${items[0].id}`, { headers: { range: "bytes=0-99" } });
    expect(res.status()).toBe(206);
    expect((await res.body()).length).toBe(100);
    expect(res.headers()["cache-control"]).toContain("immutable");
  });

  test("admin pages are not indexable", async ({ request }) => {
    const res = await request.get("/admin/login");
    expect(res.headers()["x-robots-tag"]).toContain("noindex");
  });

  test("security headers are sent", async ({ request }) => {
    const h = (await request.get("/")).headers();
    expect(h["x-content-type-options"]).toBe("nosniff");
    expect(h["x-frame-options"]).toBe("SAMEORIGIN");
    expect(h["x-powered-by"]).toBeUndefined();
  });
});
