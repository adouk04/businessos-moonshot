import { expect, test } from "@playwright/test";
import { registerAndOnboard } from "./helpers";

test("services: create, validate, edit, deactivate, reactivate", async ({ page }) => {
  await registerAndOnboard(page, "svc");
  await page.goto("/services");
  await expect(page.getByRole("heading", { name: "No services yet" })).toBeVisible();

  // Validation: field-level errors, values kept.
  await page.getByRole("link", { name: "New service" }).click();
  await expect(page).toHaveURL(/\/services\/new$/);
  await page.getByLabel("Service name").fill("Skin fade");
  await page.getByLabel("Price ($)").fill("abc");
  await page.getByRole("button", { name: "Create service" }).click();
  await expect(page.getByText("Enter a valid price, like 45 or 45.50.")).toBeVisible();
  await expect(page.getByText("Enter a duration in minutes.")).toBeVisible();
  await expect(page.getByLabel("Service name")).toHaveValue("Skin fade");

  // Create.
  await page.getByLabel("Price ($)").fill("$45.50");
  await page.getByLabel("Duration (minutes)").fill("40");
  await page.getByRole("button", { name: "Create service" }).click();
  await expect(page).toHaveURL(/\/services$/);
  const row = page.getByRole("row", { name: /Skin fade/ });
  await expect(row).toContainText("$45.50");
  await expect(row).toContainText("40 min");
  await expect(row).toContainText("Active");

  // Edit: form is prefilled with exact cents.
  await page.getByRole("link", { name: "Edit Skin fade" }).click();
  await expect(page.getByLabel("Price ($)")).toHaveValue("45.50");
  await page.getByLabel("Price ($)").fill("50");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page).toHaveURL(/\/services$/);
  await expect(page.getByRole("row", { name: /Skin fade/ })).toContainText("$50.00");

  // Deactivate and reactivate (never deleted).
  await page.getByRole("button", { name: "Deactivate Skin fade" }).click();
  await expect(page.getByRole("row", { name: /Skin fade/ })).toContainText("Inactive");
  await page.getByRole("button", { name: "Activate Skin fade" }).click();
  await expect(page.getByRole("row", { name: /Skin fade/ })).toContainText("Active");
});

test("services: an unknown or malformed ID shows not found", async ({ page }) => {
  await registerAndOnboard(page, "svc404");
  // The page streams behind Suspense, so the HTTP status is already 200 when
  // notFound() runs; assert the rendered not-found UI instead.
  for (const id of ["not-a-uuid", "00000000-0000-4000-8000-000000000000"]) {
    await page.goto(`/services/${id}/edit`);
    await expect(page.getByRole("heading", { name: "Not found" })).toBeVisible();
    await expect(page.getByLabel("Service name")).toHaveCount(0);
  }
});
