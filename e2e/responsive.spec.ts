import { expect, test } from "@playwright/test";
import { ROUTES, trackErrors } from "./helpers";

// Every page, on the project's device, plus a sweep of extra widths on desktop.
for (const route of ROUTES) {
  test(`${route} renders cleanly with no overflow or errors`, async ({ page }) => {
    const errors = trackErrors(page);
    const res = await page.goto(route, { waitUntil: "networkidle" });
    expect(res?.status()).toBe(200);
    await expect(page.locator("h1").first()).toBeVisible();
    await expect(page.locator("header").first()).toBeVisible();

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, "horizontal overflow").toBeLessThanOrEqual(0);

    // Scroll through the whole page so lazy images & reveals run.
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 500) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 60));
      }
    });
    await page.waitForLoadState("networkidle");

    const broken = await page.evaluate(() =>
      [...document.images].filter((i) => i.complete && i.currentSrc && i.naturalWidth === 0).map((i) => i.currentSrc),
    );
    expect(broken, "broken images").toEqual([]);
    expect(errors, "console errors").toEqual([]);
  });
}

test.describe("width sweep", () => {
  // Each test loads every page; the first ones also pay for the server optimising every image size cold.
  test.describe.configure({ timeout: 120_000 });
  test.beforeEach(({}, info) => test.skip(info.project.name !== "desktop-chrome", "desktop only"));
  for (const width of [320, 360, 414, 600, 768, 834, 1024, 1180, 1280, 1680, 1920, 2560]) {
    test(`no horizontal overflow at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      for (const route of ROUTES) {
        await page.goto(route, { waitUntil: "domcontentloaded" });
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow, `${route} @ ${width}px`).toBeLessThanOrEqual(0);
        // Headline fits inside the viewport.
        const box = await page.locator("h1").first().boundingBox();
        expect(box!.x).toBeGreaterThanOrEqual(0);
        expect(box!.x + box!.width).toBeLessThanOrEqual(width + 1);
      }
    });
  }

  // The hero slider takes the largest size whose label fits: on no screen is "Slide to …" cut.
  for (const width of [320, 360, 390, 430, 768, 1440]) {
    test(`the hero slider's label is whole at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 700 });
      await page.goto("/", { waitUntil: "networkidle" });
      const label = page.locator('.hero-slide [data-glass-slide="label"]');
      await expect(label).toContainText(/slide to/i);
      // The text's own width against the room the label has (not scrollWidth: the shimmer band
      // sweeping across the label is moved past its edges and would count).
      const cut = await label.evaluate((e) => {
        const text = e.firstElementChild!.getBoundingClientRect();
        const room = e.getBoundingClientRect();
        return text.left < room.left - 0.5 || text.right > room.right + 0.5;
      });
      expect(cut, `label cut at ${width}px`).toBe(false);
    });
  }
});

test("SEO essentials are present", async ({ page, request }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/Through My Iris/);
  expect(await page.locator('meta[name="description"]').getAttribute("content")).toBeTruthy();
  expect(await page.locator('meta[property="og:image"]').getAttribute("content")).toBeTruthy();
  expect(await page.locator('script[type="application/ld+json"]').count()).toBeGreaterThan(0);
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("Disallow: /admin");
  expect((await request.get("/sitemap.xml")).status()).toBe(200);
});
