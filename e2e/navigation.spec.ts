import { expect, test } from "@playwright/test";

test("primary navigation reaches every page", async ({ page }) => {
  const isMobile = (page.viewportSize()?.width ?? 1024) < 768;
  await page.goto("/");
  const pages = [
    ["Gallery", /\/gallery$/],
    ["About", /\/about$/],
    ["Stories", /\/testimonials$/],
    ["Contact", /\/contact$/],
  ] as const;
  for (const [label, url] of pages) {
    if (isMobile) {
      await page.getByRole("button", { name: "Open menu" }).click();
      await page.getByRole("dialog", { name: "Menu" }).getByRole("link", { name: label, exact: true }).click();
    } else {
      await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: label, exact: true }).click();
    }
    await expect(page).toHaveURL(url);
    await expect(page.locator("h1").first()).toBeVisible();
    await expect(page.getByRole("dialog", { name: "Menu" })).toHaveCount(0);
  }
});

test("header CTA leads to the enquiry form", async ({ page }) => {
  const isMobile = (page.viewportSize()?.width ?? 1024) < 768;
  await page.goto("/about");
  if (isMobile) {
    await page.getByRole("button", { name: "Open menu" }).click();
    await page.getByRole("dialog", { name: "Menu" }).getByRole("link", { name: "Enquire" }).click();
  } else {
    await page.getByRole("banner").getByRole("link", { name: "Enquire" }).click();
  }
  await expect(page).toHaveURL(/\/contact$/);
  await expect(page.getByRole("textbox", { name: /^Your name/ })).toBeVisible();
});

test("there is no link to the admin anywhere on the public site", async ({ page }) => {
  for (const r of ["/", "/gallery", "/about", "/testimonials", "/contact"]) {
    await page.goto(r);
    expect(await page.locator('a[href^="/admin"]').count()).toBe(0);
  }
});

test("sliding the hero slider opens the gallery", async ({ page }) => {
  await page.goto("/");
  const slider = page.getByRole("slider", { name: /^Slide to/ });
  await expect(slider).toBeVisible();
  const box = (await slider.boundingBox())!;
  const y = box.y + box.height / 2;
  // Drag the thumb from its home to the far end, as a finger would.
  await page.mouse.move(box.x + box.height / 2, y);
  await page.mouse.down();
  for (let i = 1; i <= 15; i++) {
    await page.mouse.move(box.x + box.height / 2 + ((box.width - box.height) * i) / 15, y);
    await page.waitForTimeout(16);
  }
  await page.mouse.up();
  await expect(page).toHaveURL(/\/gallery$/);
});

test("the hero slider works from the keyboard, and the date link stays reachable", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  await expect(page.getByRole("link", { name: /Check your date/ })).toBeVisible();
  // A key pressed before the page has started up only scrolls it: try again until the slider takes it.
  await expect(async () => {
    await page.getByRole("slider", { name: /^Slide to/ }).focus();
    await page.keyboard.press("End");
    await expect(page).toHaveURL(/\/gallery$/, { timeout: 2000 });
  }).toPass({ timeout: 15_000 });
});

test("coming back from the gallery, the hero slider is ready to slide again", async ({ page }) => {
  await page.goto("/");
  const slider = page.getByRole("slider", { name: /^Slide to/ });
  await slider.focus();
  await page.keyboard.press("End");
  await expect(page).toHaveURL(/\/gallery$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  // Not left "Opening" from the first trip: idle, and it works again.
  await expect(slider).toHaveAttribute("data-state", "idle");
  await expect(slider).toHaveAttribute("aria-busy", "false");
  await slider.focus();
  await page.keyboard.press("End");
  await expect(page).toHaveURL(/\/gallery$/);
});
