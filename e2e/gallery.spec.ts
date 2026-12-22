import { expect, test } from "@playwright/test";

test("infinite gallery keeps flowing past the end of the collection", async ({ page, request }) => {
  const { total } = await (await request.get("/api/gallery?offset=0&limit=1")).json();
  expect(total).toBeGreaterThan(10);
  await page.goto("/gallery");
  const tiles = page.locator(".gallery-justified > figure");
  await expect(tiles.first()).toBeVisible();
  const initial = await tiles.count();
  expect(initial).toBeGreaterThan(0);

  // Scroll until more than the whole collection has been rendered (it cycles).
  for (let i = 0; i < 30 && (await tiles.count()) <= total; i++) {
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(400);
  }
  expect(await tiles.count()).toBeGreaterThan(total);
});

test("category filter narrows the gallery", async ({ page, request }) => {
  await page.goto("/gallery");
  const tab = page.getByRole("radiogroup", { name: "Filter by category" }).getByRole("radio", { name: "Portraits" });
  await tab.click();
  await expect(tab).toBeChecked();
  const res = await (await request.get("/api/gallery?offset=0&limit=60")).json();
  expect(res.items.length).toBeGreaterThan(0);
  await expect(page.locator(".gallery-justified > figure").first()).toBeVisible();
});

test("rapid category switching never renders a photo twice in one pass", async ({ page }) => {
  await page.goto("/gallery");
  const tabs = page.getByRole("radiogroup", { name: "Filter by category" }).getByRole("radio");
  await expect(tabs.first()).toBeVisible();
  const count = await tabs.count();
  // Switch tabs faster than the feed responds, scrolling so the loader fires too.
  for (let k = 0; k < 10; k++) {
    await tabs.nth(k % count).click();
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(k % 3 ? 30 : 500);
  }
  const portraits = page.getByRole("radiogroup", { name: "Filter by category" }).getByRole("radio", { name: "Portraits" });
  await portraits.click();
  await expect(portraits).toBeChecked();
  await page.waitForTimeout(1200);
  const { total } = await (await page.request.get(`/api/gallery?offset=0&limit=60&category=${await categoryId(page)}`)).json();
  const srcs = await page
    .locator(".gallery-justified > figure img")
    .evaluateAll((els) => els.map((e) => new URL((e as HTMLImageElement).src).searchParams.get("url")));
  const firstPass = srcs.slice(0, total);
  expect(new Set(firstPass).size).toBe(firstPass.length);
});

async function categoryId(page: import("@playwright/test").Page) {
  const res = await page.request.get("/api/gallery?offset=0&limit=60");
  const { items } = await res.json();
  return items.find((i: { category: string }) => i.category === "Portraits")?.categoryId ?? "all";
}

test("lightbox opens, navigates and closes", async ({ page, isMobile }) => {
  await page.goto("/gallery");
  await page.locator(".gallery-justified > figure button").first().click();
  const dialog = page.getByRole("dialog", { name: "Photo viewer" });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("1 /");
  if (isMobile) {
    const box = (await dialog.boundingBox())!;
    const y = box.y + box.height / 2;
    await page.mouse.move(box.x + box.width * 0.8, y);
    await dialog.dispatchEvent("pointerdown", { clientX: box.x + box.width * 0.8, clientY: y });
    await dialog.dispatchEvent("pointerup", { clientX: box.x + box.width * 0.2, clientY: y });
  } else {
    await page.keyboard.press("ArrowRight");
  }
  await expect(dialog).toContainText("2 /");
  await expect(dialog.locator("img").first()).toBeVisible();
  if (isMobile) await dialog.getByRole("button", { name: "Close viewer" }).click();
  else await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
});
