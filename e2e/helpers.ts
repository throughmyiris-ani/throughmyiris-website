import { expect, type Page } from "@playwright/test";
import { ADMIN } from "../playwright.config";

export const ROUTES = ["/", "/gallery", "/about", "/testimonials", "/contact"];

/** Collect console errors & uncaught exceptions on a page. */
export function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    // "WebGL: context lost." is WebKit's own log line when headless software GL drops a context
    // under load; the liquid-glass engine handles the event and keeps working, so it isn't a page error.
    if (m.type() === "error" && !/favicon|Failed to load resource.*(404|net::ERR_ABORTED)|^WebGL: context lost\.?$/i.test(m.text())) errors.push(m.text());
  });
  return errors;
}

export async function login(page: Page) {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(ADMIN.email);
  await page.getByLabel("Password").fill(ADMIN.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/admin$/);
}

/** A tiny real JPEG generated in-memory. */
export async function makeJpeg(width = 900, height = 600, shade = 120) {
  const sharp = (await import("sharp")).default;
  return sharp({ create: { width, height, channels: 3, background: { r: shade, g: shade, b: shade } } })
    .jpeg({ quality: 80 })
    .toBuffer();
}
