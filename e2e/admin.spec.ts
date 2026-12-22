import { expect, test } from "@playwright/test";
import { login, makeJpeg } from "./helpers";

test.describe.configure({ mode: "serial" });

test("admin is protected and rejects wrong credentials", async ({ page }) => {
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/login/);
  await page.getByLabel("Email").fill("admin@test.local");
  await page.getByLabel("Password").fill("wrong-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("That email and password don't match.")).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/login/);
});

test("editing page text publishes it to the live site", async ({ page }) => {
  await login(page);
  await page.goto("/admin#home");
  const title = `Stories in light ${Date.now()}`;
  const hero = page.getByRole("group", { name: "Hero" });
  await hero.getByLabel("Headline", { exact: true }).fill(title);
  await page.getByRole("button", { name: "Publish" }).click();
  await expect(page.getByText("Published — your changes are live").first()).toBeVisible();
  await page.goto("/");
  await expect(page.locator("h1")).toHaveText(title);
});

test("theme preset changes site colours", async ({ page }) => {
  test.slow(); // two publishes plus a cold /about render
  await login(page);
  await page.goto("/admin#theme");
  await page.getByRole("button", { name: /Warm beige/ }).click();
  await page.getByRole("button", { name: "Publish" }).click();
  await expect(page.getByText("Published — your changes are live").first()).toBeVisible();
  await page.goto("/about");
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bg).toBe("rgb(244, 239, 230)");
  // restore
  await page.goto("/admin#theme");
  await page.getByRole("button", { name: /Monochrome/ }).click();
  await page.getByRole("button", { name: "Publish" }).click();
  await expect(page.getByText("Published — your changes are live").first()).toBeVisible();
});

test("uploading to the gallery shows up on the public gallery", async ({ page, request }) => {
  const before = (await (await request.get("/api/gallery?offset=0&limit=1")).json()).total as number;
  await login(page);
  await page.goto("/admin#gallery");
  await page.getByRole("radiogroup", { name: "Category" }).getByRole("radio", { name: "Weddings" }).click();
  const jpeg = await makeJpeg(1200, 800, 90);
  await page.getByTestId("gallery-upload").setInputFiles([
    { name: "e2e-one.jpg", mimeType: "image/jpeg", buffer: jpeg },
    { name: "e2e-two.jpg", mimeType: "image/jpeg", buffer: await makeJpeg(800, 1200, 160) },
  ]);
  await expect(page.getByRole("region", { name: "Notifications" }).getByText("Added 2 to Weddings")).toBeVisible({ timeout: 30_000 });
  await expect.poll(async () => (await (await request.get("/api/gallery?offset=0&limit=1")).json()).total).toBe(before + 2);

  // Edit caption + feature, then delete one.
  await page.getByRole("button", { name: "Edit e2e-one.jpg" }).click();
  const dialog = page.getByRole("dialog", { name: "Edit photo" });
  await dialog.getByLabel("Caption").fill("Golden hour, Coimbatore");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("region", { name: "Notifications" }).getByText("Saved", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Edit e2e-two.jpg" }).click();
  await page.getByRole("dialog", { name: "Edit photo" }).getByRole("button", { name: "Delete" }).click();
  await page.getByRole("alertdialog", { name: "Delete this item?" }).getByRole("button", { name: "Delete" }).click();
  await expect(page.getByRole("region", { name: "Notifications" }).getByText("Deleted", { exact: true })).toBeVisible();
  await expect.poll(async () => (await (await request.get("/api/gallery?offset=0&limit=1")).json()).total).toBe(before + 1);
  const all = await (await request.get("/api/gallery?offset=0&limit=60")).json();
  expect(all.items.some((i: { caption: string }) => i.caption === "Golden hour, Coimbatore")).toBe(true);
});

test("categories can be created, renamed and deleted", async ({ page }) => {
  await login(page);
  await page.goto("/admin#gallery");
  const categories = page.getByRole("radiogroup", { name: "Category" });
  await page.getByRole("button", { name: "New category" }).click();
  const create = page.getByRole("dialog", { name: "New Category" });
  await create.getByLabel("Name (e.g. Weddings)").fill("Maternity");
  await create.getByRole("button", { name: "Create" }).click();
  await expect(categories.getByRole("radio", { name: "Maternity" })).toBeChecked();
  await page.getByRole("button", { name: "Rename" }).click();
  const rename = page.getByRole("dialog", { name: "Rename Category" });
  await rename.getByLabel("Name").fill("Maternity & Newborn");
  await rename.getByRole("button", { name: "Rename" }).click();
  await expect(categories.getByRole("radio", { name: "Maternity & Newborn" })).toBeVisible();
  await page.getByRole("button", { name: "Delete category" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete Category" }).click();
  await expect(categories.getByRole("radio", { name: /^Maternity/ })).toHaveCount(0);
});

test("media library upload can be used for a testimonial video link and list items", async ({ page }) => {
  await login(page);
  await page.goto("/admin#testimonials");
  await page.getByRole("button", { name: "Add testimonial" }).click();
  const item = page.locator("li").filter({ has: page.getByLabel("Name(s)") }).last();
  await item.getByLabel("Name(s)").fill("Meera & Rahul");
  await item.getByLabel("Quote").fill("Every frame feels like a memory.");
  await item.getByLabel("…or YouTube / Vimeo link").fill("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
  await item.getByRole("button", { name: "Choose" }).first().click();
  const picker = page.getByRole("dialog", { name: "Choose media" });
  await picker.locator('input[type="file"]').setInputFiles({ name: "couple.jpg", mimeType: "image/jpeg", buffer: await makeJpeg(1000, 1250, 70) });
  await expect(picker).toHaveCount(0, { timeout: 30_000 });
  await page.getByRole("button", { name: "Publish" }).click();
  await expect(page.getByText("Published — your changes are live").first()).toBeVisible();

  await page.goto("/testimonials");
  await expect(page.getByText("Every frame feels like a memory.")).toBeVisible();
  await page.getByRole("button", { name: "Play testimonial from Meera & Rahul" }).click();
  await expect(page.locator('iframe[src*="youtube-nocookie.com/embed/dQw4w9WgXcQ"]')).toBeVisible();
  await page.keyboard.press("Escape");
});

test("sign out ends the session", async ({ page }) => {
  await login(page);
  await page.getByRole("button", { name: "Sign out" }).first().click();
  await expect(page).toHaveURL(/\/admin\/login/);
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/login/);
});
