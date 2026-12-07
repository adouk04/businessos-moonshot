import { expect, test } from "@playwright/test";
import { registerAndOnboard } from "./helpers";

test("owner updates the business profile and Opportunities thresholds", async ({ page }) => {
  await registerAndOnboard(page, "settings", "Old Name Barbers");
  await page.goto("/settings");

  // Defaults from onboarding and the schema.
  await expect(page.getByLabel("Business name")).toHaveValue("Old Name Barbers");
  await expect(page.getByLabel("Timezone")).toHaveValue("America/Los_Angeles");
  await expect(page.getByLabel("Minimum visits for a personal pattern")).toHaveValue("3");
  await expect(page.getByLabel("Default return window (days)")).toHaveValue("45");

  // Invalid values are rejected with field messages and nothing is saved.
  await page.getByLabel("Default return window (days)").fill("0");
  await page.getByLabel("Minimum visits for a personal pattern").fill("1");
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByText("The default return window must be between 1 and 730.")).toBeVisible();
  await expect(page.getByText("The minimum visits must be between 2 and 50.")).toBeVisible();

  await page.getByLabel("Business name").fill("Fade Factory");
  await page.getByLabel("Industry").selectOption("salon");
  await page.getByLabel("Timezone").selectOption("America/Chicago");
  await page.getByLabel("Minimum visits for a personal pattern").fill("4");
  await page.getByLabel("Default return window (days)").fill("60");
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByRole("status")).toHaveText("Settings saved.");

  // Saved values persist and are used elsewhere in the app.
  await page.reload();
  await expect(page.getByLabel("Business name")).toHaveValue("Fade Factory");
  await expect(page.getByLabel("Industry")).toHaveValue("salon");
  await expect(page.getByLabel("Timezone")).toHaveValue("America/Chicago");
  await expect(page.getByText("Fade Factory", { exact: true }).first()).toBeVisible(); // header

  await page.goto("/intelligence/opportunities");
  await expect(page.getByText("Customers with 4 or more visits")).toBeVisible();
  await expect(page.getByText("use your default of 60 days")).toBeVisible();
});
