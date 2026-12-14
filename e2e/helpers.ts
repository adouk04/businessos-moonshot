import { expect, type Page } from "@playwright/test";

/**
 * A form control by its label, ignoring hidden copies. Next keeps recently
 * visited pages mounted but hidden, so the same label can exist twice.
 */
export function field(page: Page, label: string | RegExp, options?: { exact?: boolean }) {
  return page.getByLabel(label, options).filter({ visible: true });
}

export const E2E_EMAIL_DOMAIN = "example.test";
export const E2E_PASSWORD = "e2e-Password-123!";

export function uniqueEmail(label: string) {
  return `e2e-${label}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@${E2E_EMAIL_DOMAIN}`;
}

/** Registers a brand-new user through the UI and completes business onboarding. */
export async function registerAndOnboard(page: Page, label: string, businessName = "Test Barbershop") {
  const email = uniqueEmail(label);
  await page.goto("/register");
  await field(page, "Email").fill(email);
  await field(page, "Password").fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();

  await expect(page).toHaveURL(/\/onboarding$/);
  await field(page, "Business name").fill(businessName);
  await field(page, "Industry").selectOption("barbershop");
  await page.getByRole("button", { name: "Create workspace" }).click();

  await expect(page).toHaveURL(/\/dashboard$/);
  return { email, password: E2E_PASSWORD, businessName };
}

export async function createService(page: Page, s: { name: string; price: string; minutes: string }) {
  await page.goto("/services/new");
  await field(page, "Service name").fill(s.name);
  await field(page, "Price ($)").fill(s.price);
  await field(page, "Duration (minutes)").fill(s.minutes);
  await page.getByRole("button", { name: "Create service" }).click();
  await expect(page).toHaveURL(/\/services$/);
}

/** Creates a customer and leaves the page on their profile. */
export async function createCustomer(page: Page, c: { name: string; email?: string; phone?: string }) {
  await page.goto("/customers/new");
  await field(page, "Name", { exact: true }).fill(c.name);
  if (c.email) await field(page, "Email (optional)").fill(c.email);
  if (c.phone) await field(page, "Phone (optional)").fill(c.phone);
  await page.getByRole("button", { name: "Create customer" }).click();
  await expect(page.getByRole("heading", { level: 1, name: c.name })).toBeVisible();
}
