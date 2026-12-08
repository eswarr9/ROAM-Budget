import { expect, type Page } from "@playwright/test";

export const TRIP = "/app/trips/00000000-0000-4000-8000-000000000001";

export async function expectTotals(page: Page, totals: { spent: string; remaining: string; percent?: string }) {
  await expect(page.getByTestId("spent")).toHaveText(totals.spent);
  await expect(page.getByTestId("remaining")).toHaveText(totals.remaining);
  if (totals.percent) await expect(page.getByTestId("percent")).toHaveText(totals.percent);
}

export async function addExpense(page: Page, fields: { merchant: string; amount: string; currency?: string; date?: string }) {
  await page.getByRole("button", { name: "Add expense" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Paid to").fill(fields.merchant);
  if (fields.currency) await dialog.getByLabel("Currency").selectOption(fields.currency);
  await dialog.getByLabel("Amount").fill(fields.amount);
  await dialog.getByLabel("Date").fill(fields.date ?? "2026-07-14");
  await dialog.getByRole("button", { name: "Add expense" }).click();
  await expect(dialog).toBeHidden();
}
