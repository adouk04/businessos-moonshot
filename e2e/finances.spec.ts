import { expect, test, type Page } from "@playwright/test";
import { createCustomer, createService, registerAndOnboard, field } from "./helpers";

/** Books an appointment in the past (so the "Past" view lists it). */
async function bookPast(page: Page, customer: string, serviceLabel: string, when: string) {
  await page.goto("/appointments/new");
  await field(page, "Customer").selectOption({ label: customer });
  await field(page, "Service").selectOption({ label: serviceLabel });
  await field(page, "Date and time").fill(when);
  await page.getByRole("button", { name: "Book appointment" }).click();
  await expect(page).toHaveURL(/\/appointments$/);
}

test("finances: appointment sale, duplicate prevention, confirmation, expenses, totals", async ({ page }) => {
  await registerAndOnboard(page, "fin");
  await createService(page, { name: "Cut", price: "40", minutes: "30" });
  await createCustomer(page, { name: "Eve Stone" });
  await createCustomer(page, { name: "Finn Hale" });
  // A fixed past date keeps the test independent of today's date.
  await bookPast(page, "Eve Stone", "Cut: $40.00, 30 min", "2026-01-10T10:00");
  await bookPast(page, "Finn Hale", "Cut: $40.00, 30 min", "2026-01-12T11:00");

  await page.goto("/appointments?view=past");
  // Scheduled appointments offer no "Record sale" (payment comes after the visit).
  await expect(page.getByRole("link", { name: /^Record sale: Eve Stone/ })).toHaveCount(0);
  await page.getByRole("button", { name: /^Complete: Eve Stone/ }).click();
  await expect(page.getByRole("row", { name: /Eve Stone/ })).toContainText("Completed");

  // Record the sale from the appointment: amount and date are prefilled.
  await page.getByRole("link", { name: /^Record sale: Eve Stone/ }).click();
  await expect(field(page, "Amount ($)")).toHaveValue("40.00");
  await expect(field(page, "Date paid")).toHaveValue("2026-01-10");
  await field(page, "Amount ($)").fill("45");
  await field(page, "Description (optional)").fill("tip included");
  await page.getByRole("button", { name: "Record sale" }).click();
  await expect(page).toHaveURL(/\/finances$/);

  // The appointment now shows Paid and can't be paid again.
  await page.goto("/appointments?view=past");
  await expect(page.getByRole("row", { name: /Eve Stone/ })).toContainText("Paid");
  await expect(page.getByRole("link", { name: /^Record sale: Eve Stone/ })).toHaveCount(0);

  // A no-show needs explicit confirmation before a payment is recorded.
  await page.getByRole("button", { name: /^No-show: Finn Hale/ }).click();
  await page.getByRole("link", { name: /^Record sale: Finn Hale/ }).click();
  await expect(page).toHaveURL(/\/finances\/sales\/new\?appointment=/);
  const saleUrl = page.url();
  await field(page, "Amount ($)").fill("20");
  await page.getByRole("button", { name: "Record sale" }).click();
  await expect(page.getByText("This appointment is no-show. Tick the box")).toBeVisible();
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Record sale" }).click();
  await expect(page).toHaveURL(/\/finances$/);

  // Revisiting the sale form for a paid appointment explains instead of offering a second sale.
  await page.goto(saleUrl);
  await expect(page.getByText("A sale is already recorded for this appointment")).toBeVisible();
  await expect(page.getByRole("button", { name: "Record sale" })).toHaveCount(0);

  // Expense with validation.
  await page.goto("/finances/expenses/new");
  await field(page, "Amount ($)").fill("0");
  await page.getByRole("button", { name: "Record expense" }).click();
  await expect(page.getByText("The amount must be more than $0.")).toBeVisible();
  await expect(page.getByText("Choose a category.")).toBeVisible();
  await field(page, "Amount ($)").fill("12.50");
  await field(page, "Date").fill("2026-01-15");
  await field(page, "Category").selectOption("supplies");
  await page.getByRole("button", { name: "Record expense" }).click();
  await expect(page).toHaveURL(/\/finances$/);

  // January totals (hand-computed): revenue 45 + 20 = $65.00, expenses $12.50, surplus $52.50.
  await field(page, "Start date").fill("2026-01-01");
  await field(page, "End date").fill("2026-01-31");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page).toHaveURL(/from=2026-01-01&to=2026-01-31/);
  await expect(page.getByText("$65.00")).toBeVisible();
  await expect(page.getByText("2 recorded sales")).toBeVisible();
  await expect(page.getByText("$52.50")).toBeVisible();
  await expect(page.getByText("Not accounting net profit.")).toBeVisible();
  await expect(page.getByRole("row", { name: /Supplies/ })).toContainText("−$12.50");
  await expect(page.getByRole("row", { name: /Eve Stone/ })).toContainText("tip included");

  // The customer's profile shows the sale.
  await page.goto("/customers");
  await page.getByRole("link", { name: "Eve Stone" }).click();
  await expect(page.getByRole("row", { name: /tip included/ })).toContainText("$45.00");

  // An invalid custom range falls back with a message.
  await page.goto("/finances?from=2026-02-01&to=2026-01-01");
  await expect(page.getByText("The start date must be on or before the end date.")).toBeVisible();
});

test("finances: a walk-in sale without an appointment, then delete it", async ({ page }) => {
  await registerAndOnboard(page, "finwalk");
  await page.goto("/finances");
  await expect(page.getByRole("heading", { name: "Nothing recorded in this period" })).toBeVisible();
  await page.getByRole("link", { name: "Record sale" }).click();
  await field(page, "Amount ($)").fill("15");
  await page.getByRole("button", { name: "Record sale" }).click();
  await expect(page).toHaveURL(/\/finances$/);
  await expect(page.getByText("1 recorded sales")).toBeVisible();

  // Deleting needs a second, explicit confirmation; Cancel keeps the sale.
  const label = /sale of \$15\.00/;
  await page.getByRole("button", { name: new RegExp(`^Delete ${label.source}`) }).click();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByText("1 recorded sales")).toBeVisible();
  await page.getByRole("button", { name: new RegExp(`^Delete ${label.source}`) }).click();
  await page.getByRole("button", { name: new RegExp(`^Confirm delete ${label.source}`) }).click();
  await expect(page.getByRole("heading", { name: "Nothing recorded in this period" })).toBeVisible();
});
