import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test.describe.configure({ mode: "serial" });

test("enquiry form validates, submits and lands in the admin inbox", async ({ page }) => {
  await page.goto("/contact");
  // Sending an empty form: each required field shakes and says what it needs.
  await page.getByRole("button", { name: "Send enquiry" }).click();
  await expect(page.getByText("Please tell us your name.").first()).toBeVisible();
  await expect(page.getByText("Enter your email address.").first()).toBeVisible();
  await page.getByRole("textbox", { name: /^Email/ }).fill("not-an-email");
  await page.getByRole("button", { name: /Send enquiry|Try again/ }).click();
  await expect(page.getByText("Enter a valid email address.").first()).toBeVisible();

  const name = `E2E Tester ${Date.now()}`;
  await page.getByRole("textbox", { name: /^Your name/ }).fill(name);
  await page.getByRole("textbox", { name: /^Email/ }).fill("tester@example.com");
  await page.getByRole("textbox", { name: /^Phone \/ WhatsApp/ }).fill("+91 98765 43210");
  await page.getByRole("combobox", { name: "Occasion" }).click();
  await page.getByRole("option", { name: /^Wedding/ }).click();
  await expect(page.getByRole("combobox", { name: "Occasion" })).toContainText("Wedding");
  // A date a year from now, in the date field.
  const nextYear = new Date().getFullYear() + 1;
  await page.getByLabel("Event date").fill(`${nextYear}-06-15`);
  await page.getByRole("textbox", { name: /^Location \/ venue/ }).fill("Coimbatore");
  await page.getByLabel("Tell us about your plans").fill("Two-day wedding, about 300 guests.");
  await page.getByRole("button", { name: /Send enquiry|Try again/ }).click();
  await expect(page.getByRole("status").filter({ hasText: "Thank you" })).toBeVisible({ timeout: 15_000 });

  await login(page);
  await page.goto("/admin#enquiries");
  await expect(page.getByText(name)).toBeVisible();
  await page.getByText(name).click();
  await expect(page.getByText("Two-day wedding, about 300 guests.")).toBeVisible();
  await expect(page.getByText(String(nextYear)).first()).toBeVisible();
});
