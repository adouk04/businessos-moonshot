import { expect, test } from "@playwright/test";
import { createService, registerAndOnboard } from "./helpers";

/**
 * Hand-calculated: $50, +10% -> $55. 100 appointments.
 *   pessimistic -15% -> 85 -> $4,675.00 · expected -5% -> 95 -> $5,225.00 · optimistic 0% -> $5,500.00
 *   cost $20: contribution today $3,000.00; expected 35 x 95 = $3,325.00 (+$325.00)
 *   break-even 3000 / 35 = 85.7 -> 86 appointments, i.e. lose up to 14.28%
 */
test("simulates a price change across three hypothetical scenarios", async ({ page }) => {
  await registerAndOnboard(page, "sim");
  await createService(page, { name: "Classic cut", price: "50", minutes: "30" });

  await page.goto("/intelligence/simulator");
  // A service link prefills the price without running anything.
  await page.getByRole("link", { name: "Classic cut ($50.00)" }).click();
  await expect(page.getByLabel("Current price ($)")).toHaveValue("50.00");
  await expect(page.getByRole("table", { name: "Simulation results" })).toHaveCount(0);

  await page.getByLabel("Price change (%)").fill("10");
  await page.getByLabel("Appointments per month").fill("100");
  await page.getByLabel("Variable cost per appointment ($, optional)").fill("20");
  // Default scenario assumptions are visible and editable.
  await expect(page.getByLabel("Pessimistic")).toHaveValue("-15");
  await expect(page.getByLabel("Expected")).toHaveValue("-5");
  await expect(page.getByLabel("Optimistic")).toHaveValue("0");
  await page.getByRole("button", { name: "Run simulation" }).click();

  const table = page.getByRole("table", { name: "Simulation results" });
  await expect(table).toBeVisible();
  await expect(page.getByText("Hypothetical", { exact: true })).toBeVisible();
  const row = (name: string) => table.getByRole("row", { name: new RegExp(`^${name}`) });
  await expect(row("Price")).toContainText("$50.00");
  await expect(row("Price")).toContainText("$55.00");
  await expect(row("Appointments per month")).toContainText("85");
  await expect(row("Revenue per month")).toContainText("$5,000.00");
  await expect(row("Revenue per month")).toContainText("$4,675.00");
  await expect(row("Revenue per month")).toContainText("$5,225.00");
  await expect(row("Revenue per month")).toContainText("$5,500.00");
  await expect(row("Change in contribution")).toContainText("+$325.00");
  await expect(page.getByTestId("break-even")).toHaveText(
    "To keep today's contribution you need at least 86 appointments per month at the new price: you could lose up to 14.28% of appointments.",
  );
  // Inputs are in the URL, so the scenario can be bookmarked.
  await expect(page).toHaveURL(/change=10/);
});

test("shows field errors for invalid assumptions", async ({ page }) => {
  await registerAndOnboard(page, "sim-err");
  await page.goto("/intelligence/simulator");
  await page.getByLabel("Current price ($)").fill("0");
  await page.getByLabel("Price change (%)").fill("ten");
  await page.getByLabel("Appointments per month").fill("80");
  await page.getByRole("button", { name: "Run simulation" }).click();
  await expect(page.getByText("The current price must be more than $0.")).toBeVisible();
  await expect(page.getByText("Enter the price change as a percent, like 10 or -5.")).toBeVisible();
  await expect(page.getByRole("table", { name: "Simulation results" })).toHaveCount(0);

  // Once the fields are valid, scenarios must be in order.
  await page.getByLabel("Current price ($)").fill("40");
  await page.getByLabel("Price change (%)").fill("10");
  await page.getByLabel("Pessimistic").fill("5");
  await page.getByRole("button", { name: "Run simulation" }).click();
  await expect(page.getByText("The pessimistic case can't be better than the expected case.")).toBeVisible();
  await expect(page.getByRole("table", { name: "Simulation results" })).toHaveCount(0);
});
