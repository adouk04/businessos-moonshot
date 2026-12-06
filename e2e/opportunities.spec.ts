import { expect, test } from "@playwright/test";
import { createCustomer, createService, registerAndOnboard } from "./helpers";

test("a new business has no opportunities and sees how flagging works", async ({ page }) => {
  await registerAndOnboard(page, "opp-empty");
  await page.goto("/intelligence/opportunities");
  await expect(page.getByText("No overdue customers right now")).toBeVisible();
  await expect(page.getByText("How customers are flagged")).toBeVisible();
});

/**
 * Two repeat customers with two completed visits in early 2026 (well past the
 * 45-day default). One already has an upcoming booking, so only the other is
 * flagged (PRD M7 rules 3 and 6).
 */
test("overdue repeat customers are flagged with a reason, excluding booked ones", async ({ page }) => {
  await registerAndOnboard(page, "opp");
  await createService(page, { name: "Fade", price: "40", minutes: "45" });
  await createCustomer(page, { name: "Owen Ruiz" });
  await createCustomer(page, { name: "Pia Lane" });

  const book = async (customer: string, when: string) => {
    await page.goto("/appointments/new");
    await page.getByLabel("Customer").selectOption({ label: customer });
    await page.getByLabel("Service").selectOption({ label: "Fade: $40.00, 45 min" });
    await page.getByLabel("Date and time").fill(when);
    await page.getByRole("button", { name: "Book appointment" }).click();
    await expect(page).toHaveURL(/\/appointments$/);
  };
  await book("Owen Ruiz", "2026-01-05T10:00");
  await book("Owen Ruiz", "2026-02-05T10:00");
  await book("Pia Lane", "2026-01-12T10:00");
  await book("Pia Lane", "2026-02-12T10:00");
  await book("Pia Lane", "2030-01-15T10:00"); // upcoming

  await page.goto("/appointments?view=past");
  for (const day of ["Jan 5", "Feb 5", "Jan 12", "Feb 12"]) {
    await page.getByRole("row", { name: new RegExp(day) }).getByRole("button", { name: /^Complete:/ }).click();
    await expect(page.getByRole("row", { name: new RegExp(day) })).toContainText("Completed");
  }

  await page.goto("/intelligence/opportunities");
  const list = page.getByRole("list", { name: "Overdue customers" });
  await expect(list.getByRole("listitem")).toHaveCount(1);
  const owen = list.getByRole("listitem").filter({ hasText: "Owen Ruiz" });
  await expect(owen).toContainText("2 visits so far");
  await expect(owen).toContainText("45-day default applies");
  await expect(owen).toContainText("Last visit Feb 5, 2026");
  await expect(owen).toContainText("$40.00");
  await expect(list).not.toContainText("Pia Lane");

  const kpi = (label: string) => page.getByText(label, { exact: true }).locator("xpath=ancestor::*[@data-slot='card'][1]");
  await expect(kpi("Customers to win back")).toContainText("1");
  await expect(kpi("Potential bookings")).toContainText("$40.00");
  await expect(kpi("Potential bookings")).toContainText("Estimate, not guaranteed income");

  // Booking from an opportunity preselects the customer; nothing is sent automatically.
  await owen.getByRole("link", { name: "Book appointment for Owen Ruiz" }).click();
  await expect(page).toHaveURL(/\/appointments\/new\?customer=/);
  await expect(page.getByLabel("Customer").locator("option:checked")).toHaveText("Owen Ruiz");
});
