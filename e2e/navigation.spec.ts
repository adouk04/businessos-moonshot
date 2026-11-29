import { expect, test } from "@playwright/test";
import { registerAndOnboard } from "./helpers";

// Navigation smoke tests for the authenticated shell.

test("a new business's dashboard shows real zeros and no fabricated data", async ({ page }) => {
  await registerAndOnboard(page, "dash");
  await expect(page.getByRole("heading", { name: "Dashboard", level: 1 })).toBeVisible();
  await expect(page.getByText("Total revenue")).toBeVisible();
  // Totals over no records are genuinely $0.00; an average of nothing is undefined ("—").
  await expect(page.getByText("$0.00")).toHaveCount(3);
  await expect(page.getByText("—", { exact: true })).toHaveCount(1);
  await expect(page.getByText("No sales or expenses recorded in this period.")).toBeVisible();
  await expect(page.getByText("Nothing recorded yet.")).toBeVisible();
});

test("navigation reaches every module", async ({ page, isMobile }) => {
  await registerAndOnboard(page, "nav");
  const targets: [string, RegExp][] = [
    ["Customers", /\/customers$/],
    ["Appointments", /\/appointments$/],
    ["Services", /\/services$/],
    ["Finances", /\/finances$/],
    ["Opportunities", /\/intelligence\/opportunities$/],
    ["Decision Simulator", /\/intelligence\/simulator$/],
    ["Experiments", /\/intelligence\/experiments$/],
    ["Business Memory", /\/intelligence\/memory$/],
    ["Settings", /\/settings$/],
  ];
  for (const [name, url] of targets) {
    if (isMobile) await page.getByRole("button", { name: "Open navigation" }).click();
    await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name }).click();
    await expect(page).toHaveURL(url);
    await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  }
});
