import { expect, test } from "@playwright/test";
import { registerAndOnboard } from "./helpers";

test("plan, run and complete an experiment, then log a decision from it", async ({ page }) => {
  test.setTimeout(120_000); // long flow across several pages (dev server compiles each on first visit)
  // Next keeps recently visited pages mounted but hidden, so the same form
  // label can exist twice; only ever target the visible field.
  const field = (label: string) => page.getByLabel(label, { exact: true }).filter({ visible: true });
  await registerAndOnboard(page, "experiments");

  await page.goto("/intelligence/experiments");
  await expect(page.getByRole("heading", { name: "No experiments yet" })).toBeVisible();
  await page.getByRole("link", { name: "New experiment" }).click();

  // Validation: name required, end date not before start date.
  await field("Start date (optional)").fill("2026-12-10");
  await field("End date (optional)").fill("2026-12-01");
  await page.getByRole("button", { name: "Create experiment" }).click();
  await expect(page.getByText("Give the experiment a name.").filter({ visible: true })).toBeVisible();
  await field("Experiment name").fill("Tuesday discount");
  await page.getByRole("button", { name: "Create experiment" }).click();
  await expect(page.getByText("The end date can't be before the start date.").filter({ visible: true })).toBeVisible();

  // Start over on a fresh form (React resets a submitted form after its
  // transition ends, which can race with typing immediately after an error).
  await page.goto("/intelligence/experiments/new");
  await field("Experiment name").fill("Tuesday discount");
  await field("Hypothesis (optional)").fill("A discount fills slow Tuesday afternoons");
  await field("Target metric (optional)").fill("Tuesday bookings per week");
  await field("Baseline (optional)").fill("8 per week");
  await field("Expected outcome (optional)").fill("12 per week");
  // Keyboard submit: in mobile emulation the tap kept landing on the Notes box
  // while the page settled, though a hit test shows the button is clickable.
  await page.getByRole("button", { name: "Create experiment" }).press("Enter");

  // Detail page: draft, expected vs actual, and the causation disclaimer.
  await expect(page).toHaveURL(/\/intelligence\/experiments\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { name: "Tuesday discount" })).toBeVisible();
  await expect(page.getByText("Draft", { exact: true }).filter({ visible: true })).toBeVisible();
  await expect(page.getByTestId("expected-outcome").filter({ visible: true })).toContainText("12 per week");
  await expect(page.getByTestId("actual-outcome").filter({ visible: true })).toContainText("Not recorded yet");
  await expect(page.getByText("does not prove the experiment caused it").filter({ visible: true })).toBeVisible();

  // Start it (fills today's start date), then try to complete without an outcome.
  await page.getByRole("button", { name: "Start experiment" }).click();
  await expect(page.getByText("Active", { exact: true }).filter({ visible: true })).toBeVisible();
  await expect(page.getByText(/^From /).filter({ visible: true })).toBeVisible();
  await page.getByRole("button", { name: "Mark completed" }).click();
  await expect(page.getByText("Enter the actual outcome before marking the experiment completed.").filter({ visible: true })).toBeVisible();

  // Record the outcome, then complete.
  await page.getByRole("link", { name: "Edit" }).click();
  await field("Actual outcome").fill("11 per week");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByTestId("actual-outcome").filter({ visible: true })).toContainText("11 per week");
  await page.getByRole("button", { name: "Mark completed" }).click();
  await expect(page.getByText("Completed", { exact: true }).filter({ visible: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Mark completed" })).toHaveCount(0);

  // Log a decision from the experiment: it is preselected.
  await page.getByRole("link", { name: "Log a decision" }).click();
  await expect(field("Linked experiment (optional)").locator("option:checked")).toHaveText("Tuesday discount");
  await field("Decision").fill("Keep the Tuesday discount through January");
  await field("Date decided").fill("2026-12-12");
  await field("Why (optional)").fill("Bookings rose from 8 to 11");
  await page.getByRole("button", { name: "Save decision" }).click();
  await expect(page).toHaveURL(/\/intelligence\/memory$/);

  // A second, older decision without an experiment: the log is newest first.
  await page.getByRole("link", { name: "Log a decision" }).click();
  await field("Decision").fill("Open on Sundays");
  await field("Date decided").fill("2026-11-01");
  await page.getByRole("button", { name: "Save decision" }).click();
  const log = page.getByRole("list", { name: "Decision log" });
  await expect(log.getByRole("listitem")).toHaveCount(2);
  await expect(log.getByRole("listitem").first()).toContainText("Keep the Tuesday discount");
  await expect(log.getByRole("listitem").first().getByRole("link", { name: "Tuesday discount", exact: true })).toBeVisible();

  // Add the observed result later.
  await page.getByRole("link", { name: "Edit decision: Open on Sundays" }).click();
  await field("Observed result (optional)").fill("About 6 extra bookings a week");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(log.getByRole("listitem").last()).toContainText("About 6 extra bookings a week");

  // Delete needs confirmation.
  await page.getByRole("button", { name: "Delete decision: Open on Sundays" }).click();
  await page.getByRole("button", { name: "Confirm delete decision: Open on Sundays" }).click();
  await expect(log.getByRole("listitem")).toHaveCount(1);

  // The experiment page lists the linked decision.
  await page.getByRole("link", { name: "Tuesday discount", exact: true }).click();
  await expect(page.getByText("Keep the Tuesday discount through January").filter({ visible: true })).toBeVisible();
});
