import { expect, test } from "@playwright/test";
import { createCustomer, createService, registerAndOnboard } from "./helpers";

// Dates far from "now" so the upcoming/past split is deterministic.
const FUTURE = "2030-01-15T10:00";
const PAST = "2020-03-02T14:30";

test("appointments: book from a profile, price snapshot, status changes", async ({ page }) => {
  await registerAndOnboard(page, "appt");
  await createService(page, { name: "Beard trim", price: "25", minutes: "20" });
  await createCustomer(page, { name: "Carlos Diaz" });

  // Booking from the profile preselects the customer.
  await page.getByRole("link", { name: "Book appointment" }).click();
  await expect(page.getByLabel("Customer")).toHaveValue(/[0-9a-f-]{36}/);

  // Validation.
  await page.getByRole("button", { name: "Book appointment" }).click();
  await expect(page.getByText("Choose a service.")).toBeVisible();
  await expect(page.getByText("Choose a date and time.")).toBeVisible();

  await page.getByLabel("Service").selectOption({ label: "Beard trim: $25.00, 20 min" });
  await page.getByLabel("Date and time").fill(FUTURE);
  await page.getByRole("button", { name: "Book appointment" }).click();
  await expect(page).toHaveURL(/\/appointments$/);

  // Shown in the business timezone (America/Los_Angeles by default).
  const row = page.getByRole("row", { name: /Carlos Diaz/ });
  await expect(row).toContainText("Tue, Jan 15, 2030, 10:00 AM");
  await expect(row).toContainText("$25.00");
  await expect(row).toContainText("Scheduled");

  // Changing the service price later does not change the booked price.
  await page.goto("/services");
  await page.getByRole("link", { name: "Edit Beard trim" }).click();
  await page.getByLabel("Price ($)").fill("30");
  await page.getByRole("button", { name: "Save changes" }).click();
  await page.goto("/appointments");
  await expect(page.getByRole("row", { name: /Carlos Diaz/ })).toContainText("$25.00");

  // Cancel → Reopen → Complete. Completed is final (no buttons left).
  await page.getByRole("button", { name: /^Cancel: Carlos Diaz/ }).click();
  await expect(page.getByRole("row", { name: /Carlos Diaz/ })).toContainText("Cancelled");
  await expect(page.getByRole("button", { name: /^Complete: Carlos Diaz/ })).toHaveCount(0);
  await page.getByRole("button", { name: /^Reopen: Carlos Diaz/ }).click();
  await expect(page.getByRole("row", { name: /Carlos Diaz/ })).toContainText("Scheduled");
  await page.getByRole("button", { name: /^Complete: Carlos Diaz/ }).click();
  await expect(page.getByRole("row", { name: /Carlos Diaz/ })).toContainText("Completed");
  await expect(page.getByRole("row", { name: /Carlos Diaz/ }).getByRole("button")).toHaveCount(0);

  // Completing did not record a sale; the profile shows the visit.
  await page.getByRole("link", { name: "Carlos Diaz", exact: true }).click();
  await expect(page.getByText("No sales recorded yet.")).toBeVisible();
  await expect(page.getByRole("row", { name: /Beard trim/ })).toContainText("Completed");
});

test("appointments: past visits are listed under Past", async ({ page }) => {
  await registerAndOnboard(page, "apptpast");
  await createService(page, { name: "Wash", price: "15", minutes: "15" });
  await createCustomer(page, { name: "Dana Park" });

  await page.goto("/appointments/new");
  await page.getByLabel("Customer").selectOption({ label: "Dana Park" });
  await page.getByLabel("Service").selectOption({ label: "Wash: $15.00, 15 min" });
  await page.getByLabel("Date and time").fill(PAST);
  await page.getByRole("button", { name: "Book appointment" }).click();

  await expect(page.getByRole("heading", { name: "No upcoming appointments" })).toBeVisible();
  await page.getByRole("link", { name: "Past" }).click();
  await expect(page.getByRole("row", { name: /Dana Park/ })).toContainText("Mon, Mar 2, 2020, 2:30 PM");
  // A past no-show can be corrected to completed.
  await page.getByRole("button", { name: /^No-show: Dana Park/ }).click();
  await expect(page.getByRole("row", { name: /Dana Park/ })).toContainText("No-show");
  await page.getByRole("button", { name: /^Complete: Dana Park/ }).click();
  await expect(page.getByRole("row", { name: /Dana Park/ })).toContainText("Completed");
});

test("appointments: booking needs a customer and a service first", async ({ page }) => {
  await registerAndOnboard(page, "apptempty");
  await page.goto("/appointments/new");
  await expect(page.getByText("you need at least one customer and one active service")).toBeVisible();
  await expect(page.getByRole("link", { name: "Add a customer" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Add a service" })).toBeVisible();
});
