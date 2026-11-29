import { expect, test } from "@playwright/test";
import { createCustomer, createService, registerAndOnboard } from "./helpers";

/**
 * ROADMAP Milestone 2 acceptance flow: add service + customer → schedule →
 * complete → record sale → dashboard totals match. Uses a fixed past month
 * (via a custom range) so the result doesn't depend on today's date.
 */
test("core flow: booking to dashboard totals", async ({ page }) => {
  await registerAndOnboard(page, "core");
  await createService(page, { name: "Full detail", price: "150", minutes: "180" });
  await createService(page, { name: "Interior only", price: "80", minutes: "90" });
  await createCustomer(page, { name: "Gia Moreno" });

  const book = async (service: string, when: string) => {
    await page.goto("/appointments/new");
    await page.getByLabel("Customer").selectOption({ label: "Gia Moreno" });
    await page.getByLabel("Service").selectOption({ label: service });
    await page.getByLabel("Date and time").fill(when);
    await page.getByRole("button", { name: "Book appointment" }).click();
    await expect(page).toHaveURL(/\/appointments$/);
  };
  await book("Full detail: $150.00, 180 min", "2026-02-03T09:00");
  await book("Interior only: $80.00, 90 min", "2026-02-10T13:00");
  await book("Interior only: $80.00, 90 min", "2026-02-17T13:00");

  // Complete the first two and record their sales at the booked price; cancel the third.
  await page.goto("/appointments?view=past");
  const rows = page.getByRole("row", { name: /Gia Moreno/ });
  await expect(rows).toHaveCount(3);
  for (const day of ["Feb 3", "Feb 10"]) {
    const row = page.getByRole("row", { name: new RegExp(day) });
    await row.getByRole("button", { name: /^Complete:/ }).click();
    await expect(page.getByRole("row", { name: new RegExp(day) })).toContainText("Completed");
    await page.getByRole("row", { name: new RegExp(day) }).getByRole("link", { name: /^Record sale:/ }).click();
    await page.getByRole("button", { name: "Record sale" }).click();
    await expect(page).toHaveURL(/\/finances$/);
    await page.goto("/appointments?view=past");
  }
  await page.getByRole("row", { name: /Feb 17/ }).getByRole("button", { name: /^Cancel:/ }).click();
  await expect(page.getByRole("row", { name: /Feb 17/ })).toContainText("Cancelled");

  // One expense in the same month.
  await page.goto("/finances/expenses/new");
  await page.getByLabel("Amount ($)").fill("30");
  await page.getByLabel("Date").fill("2026-02-20");
  await page.getByLabel("Category").selectOption("supplies");
  await page.getByRole("button", { name: "Record expense" }).click();
  await expect(page).toHaveURL(/\/finances$/);

  // Hand-computed for Feb 2026:
  //   revenue 150 + 80 = $230.00 · expenses $30.00 · surplus $200.00
  //   average 23000 / 2 = $115.00 · booked 2 (1 cancelled excluded) · completed 2
  await page.goto("/dashboard?from=2026-02-01&to=2026-02-28");
  const kpi = (label: string) => page.getByText(label, { exact: true }).locator("xpath=ancestor::*[@data-slot='card'][1]");
  await expect(kpi("Total revenue")).toContainText("$230.00");
  await expect(kpi("Recorded expenses")).toContainText("$30.00");
  await expect(kpi("Estimated operating surplus")).toContainText("$200.00");
  await expect(kpi("Average transaction")).toContainText("$115.00");
  await expect(kpi("Appointments")).toContainText("2");
  await expect(kpi("Appointments")).toContainText("Excludes 1 cancelled");
  await expect(kpi("Completed")).toContainText("2");

  // Top services and the chart's table view agree with the ledger.
  await expect(page.getByRole("list", { name: "Top services" }).getByRole("listitem").filter({ hasText: "Full detail" })).toContainText("$150.00");
  await expect(page.getByRole("list", { name: "Top services" }).getByRole("listitem").filter({ hasText: "Interior only" })).toContainText("$80.00");
  await page.getByText("View as table").click();
  await expect(page.getByRole("row", { name: /Feb 3/ })).toContainText("$150.00");
  await expect(page.getByRole("row", { name: /Feb 20/ })).toContainText("$30.00");

  // A different period shows none of it.
  await page.goto("/dashboard?from=2026-03-01&to=2026-03-31");
  await expect(page.getByText("No sales or expenses recorded in this period.")).toBeVisible();
});
