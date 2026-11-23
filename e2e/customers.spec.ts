import { expect, test, type Page } from "@playwright/test";
import { registerAndOnboard } from "./helpers";

async function createCustomer(page: Page, c: { name: string; email?: string; phone?: string }) {
  await page.goto("/customers/new");
  await page.getByLabel("Name", { exact: true }).fill(c.name);
  if (c.email) await page.getByLabel("Email (optional)").fill(c.email);
  if (c.phone) await page.getByLabel("Phone (optional)").fill(c.phone);
  await page.getByRole("button", { name: "Create customer" }).click();
  await expect(page.getByRole("heading", { level: 1, name: c.name })).toBeVisible();
}

test("customers: validate, create, view profile, edit", async ({ page }) => {
  await registerAndOnboard(page, "cust");
  await page.goto("/customers");
  await expect(page.getByRole("heading", { name: "No customers yet" })).toBeVisible();

  await page.getByRole("link", { name: "New customer" }).click();
  await page.getByLabel("Email (optional)").fill("not-an-email");
  await page.getByRole("button", { name: "Create customer" }).click();
  await expect(page.getByText("Enter the customer's name.")).toBeVisible();
  await expect(page.getByText("Enter a valid email, or leave it blank.")).toBeVisible();

  await page.getByLabel("Name", { exact: true }).fill("Maria Lopez");
  await page.getByLabel("Email (optional)").fill("Maria@Example.com");
  await page.getByLabel("Phone (optional)").fill("(253) 555-0100");
  await page.getByRole("button", { name: "Create customer" }).click();

  // Lands on the profile, with empty history (no fabricated rows).
  await expect(page).toHaveURL(/\/customers\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { level: 1, name: "Maria Lopez" })).toBeVisible();
  await expect(page.getByText("maria@example.com")).toBeVisible();
  await expect(page.getByText("No appointments yet.")).toBeVisible();
  await expect(page.getByText("No sales recorded yet.")).toBeVisible();

  await page.getByRole("link", { name: "Edit" }).click();
  await expect(page.getByLabel("Phone (optional)")).toHaveValue("(253) 555-0100");
  await page.getByLabel("Name", { exact: true }).fill("Maria Lopez-Garcia");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Maria Lopez-Garcia" })).toBeVisible();
});

test("customers: case-insensitive search and archive", async ({ page }) => {
  await registerAndOnboard(page, "custsearch");
  await createCustomer(page, { name: "Ana Ruiz", email: "ana@example.com", phone: "253-555-0111" });
  await createCustomer(page, { name: "Ben Ito", phone: "206-555-0122" });

  await page.goto("/customers");
  const table = page.getByRole("table");
  await expect(table.getByRole("link")).toHaveCount(2);

  const search = async (q: string) => {
    await page.getByLabel("Search customers").fill(q);
    await page.getByRole("button", { name: "Search" }).click();
    await expect(page).toHaveURL(new RegExp(`q=${encodeURIComponent(q).replace(/%20/g, "\\+")}`));
  };

  await search("ANA");
  await expect(page.getByRole("link", { name: "Ana Ruiz" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Ben Ito" })).toHaveCount(0);

  await search("206-555");
  await expect(page.getByRole("link", { name: "Ben Ito" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Ana Ruiz" })).toHaveCount(0);

  await search("ana@example.com");
  await expect(page.getByRole("link", { name: "Ana Ruiz" })).toBeVisible();

  // Filter syntax in the query is neutralized, not executed.
  await search("x,name.neq.zzz");
  await expect(page.getByText("No customers match your search.")).toBeVisible();

  // Archive hides from the default list; "Show archived" brings it back.
  await page.goto("/customers");
  await page.getByRole("link", { name: "Ben Ito" }).click();
  await page.getByRole("button", { name: "Archive" }).click();
  await expect(page.getByText("Archived: hidden from lists and booking.")).toBeVisible();
  await page.goto("/customers");
  await expect(page.getByRole("link", { name: "Ben Ito" })).toHaveCount(0);
  await page.getByLabel("Show archived").check();
  await page.getByRole("button", { name: "Search" }).click();
  await expect(page.getByRole("link", { name: "Ben Ito" })).toBeVisible();

  await page.getByRole("link", { name: "Ben Ito" }).click();
  await page.getByRole("button", { name: "Unarchive" }).click();
  await expect(page.getByText("Archived: hidden from lists and booking.")).toHaveCount(0);
});
