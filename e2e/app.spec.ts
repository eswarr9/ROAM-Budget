import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { addExpense, expectTotals, TRIP } from "./helpers";

test("demo opens from the landing page with the expected totals", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Every Expense. One Place.");
  await page.getByRole("link", { name: "Open the demo" }).click();
  await page.getByRole("link", { name: "Summer in Thailand" }).click();
  await expectTotals(page, { spent: "AED 4,000", remaining: "AED 1,000", percent: "80%" });
  const summary = page.getByRole("region", { name: "Budget summary" });
  await expect(summary).toContainText("Spent before the tripAED 2,900");
  await expect(summary).toContainText("Spent during the tripAED 1,100");
});

test("expenses can be added, edited, refunded and deleted, and survive a reload", async ({ page }) => {
  await page.goto(TRIP);
  await addExpense(page, { merchant: "Boat snacks", amount: "1000", currency: "THB" });
  await expectTotals(page, { spent: "AED 4,110", remaining: "AED 890" });
  await page.reload();
  await expectTotals(page, { spent: "AED 4,110", remaining: "AED 890" });

  await page.goto(`${TRIP}/expenses`);
  await page.getByLabel("Search expenses").fill("boat");
  const list = page.getByTestId("expense-list");
  await expect(list.getByRole("listitem")).toHaveCount(1);
  await page.getByRole("button", { name: "Options for Boat snacks" }).click();
  await page.getByRole("menuitem", { name: "Edit" }).click();
  await page.getByRole("dialog").getByLabel("Amount").fill("500");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(list).toContainText("AED 55.00");

  await page.getByRole("button", { name: "Options for Boat snacks" }).click();
  await page.getByRole("menuitem", { name: "Record refund" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Amount").fill("501");
  await dialog.getByLabel("Date").fill("2026-07-15");
  await dialog.getByRole("button", { name: "Add refund" }).click();
  await expect(page.getByText("Refunds cannot add up to more than the original expense.")).toBeVisible();
  await dialog.getByLabel("Amount").fill("500");
  await dialog.getByRole("button", { name: "Add refund" }).click();
  await expect(dialog).toBeHidden();
  await expect(list.getByRole("listitem")).toHaveCount(2);

  await page.goto(TRIP);
  await expectTotals(page, { spent: "AED 4,000", remaining: "AED 1,000" });
  await page.goto(`${TRIP}/expenses`);
  await page.getByLabel("Type").selectOption("expense");
  await page.getByRole("button", { name: "Options for Boat snacks" }).click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await expect(page.getByRole("alertdialog")).toContainText("The refund linked to it will be deleted too");
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("Boat snacks")).toHaveCount(0);
});

test("invalid expenses are explained", async ({ page }) => {
  await page.goto(TRIP);
  await page.getByRole("button", { name: "Add expense" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Amount").fill("12.345");
  await dialog.getByRole("button", { name: "Add expense" }).click();
  await expect(dialog.getByText("Enter who you paid or what it was for")).toBeVisible();
  await expect(dialog.getByText("Enter an amount above zero in AED")).toBeVisible();
});

test("pending payments count once they are marked paid", async ({ page }) => {
  await page.goto(TRIP);
  await page.getByRole("button", { name: "Mark Kata Palms minibar as paid" }).click();
  await expectTotals(page, { spent: "AED 4,038.50", remaining: "AED 961.50" });
});

test("trips can be created, budgeted, edited and deleted", async ({ page }) => {
  await page.goto("/app");
  await page.getByRole("button", { name: "New trip" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Trip name").fill("Weekend in Muscat");
  await dialog.getByLabel("Destination").fill("Muscat, Oman");
  await dialog.getByLabel("First day").fill("2027-02-05");
  await dialog.getByLabel("Last day").fill("2027-02-01");
  await dialog.getByLabel("Total budget").fill("1500");
  await dialog.getByRole("button", { name: "Create trip" }).click();
  await expect(dialog.getByText("The trip must end on or after the day it starts")).toBeVisible();
  await dialog.getByLabel("Last day").fill("2027-02-07");
  await dialog.getByRole("button", { name: "Create trip" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Weekend in Muscat" })).toBeVisible();
  await expectTotals(page, { spent: "AED 0", remaining: "AED 1,500", percent: "0%" });

  await page.getByRole("link", { name: "Budget", exact: true }).filter({ visible: true }).click();
  await page.getByLabel("Food & drink").fill("600");
  await expect(page.getByText("AED 600 allocated, AED 900 not assigned to a category.")).toBeVisible();
  await page.getByRole("button", { name: "Save category budgets" }).click();
  await expect(page.getByText("Category budgets saved")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Food & drink")).toHaveValue("600.00");

  await page.goto("/app");
  await page.getByRole("button", { name: "Options for Weekend in Muscat" }).click();
  await page.getByRole("menuitem", { name: "Delete trip" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete trip" }).click();
  await expect(page.getByRole("link", { name: "Weekend in Muscat" })).toHaveCount(0);
});

test("a CSV statement is reviewed, duplicates are skipped, and a second import adds nothing", async ({ page }) => {
  await page.goto(`${TRIP}/imports`);
  await page.getByRole("button", { name: "Try a sample statement" }).click();
  const review = page.getByTestId("review-list");
  await expect(review.getByRole("listitem")).toHaveCount(6);
  await expect(page.getByText("1 item left out")).toBeVisible();
  await expect(page.getByLabel("Action for RIM NAM KITCHEN")).toHaveValue("skip");
  await expect(page.getByText("4 to add, 0 to update, 2 to skip")).toBeVisible();
  await page.getByRole("button", { name: "Save 4 transactions" }).click();
  await expect(page.getByText("Import finished: 4 added, 2 skipped")).toBeVisible();

  await page.getByRole("button", { name: "Try a sample statement" }).click();
  await expect(page.getByText("0 to add, 0 to update, 6 to skip")).toBeVisible();
  await expect(page.getByRole("button", { name: "Save 0 transactions" })).toBeDisabled();
});

test("an uploaded CSV can be read, and an unreadable one is refused", async ({ page }) => {
  await page.goto(`${TRIP}/imports`);
  const upload = (text: string) =>
    page.getByLabel("CSV statement file").setInputFiles({ name: "statement.csv", mimeType: "text/csv", buffer: Buffer.from(text) });
  await upload("not,a,statement\n1,2,3");
  await expect(page.getByText("No header row with a date column was found.")).toBeVisible();
  await upload("Date;Details;Amount\n12.07.2026;<img src=x onerror=alert(1)>;-45,50");
  await expect(page.getByTestId("review-list")).toContainText("<img src=x onerror=alert(1)>");
  await expect(page.getByTestId("review-list")).toContainText("AED 45.50");
});

test("sample Gmail and bank imports are labelled and can be resolved", async ({ page }) => {
  await page.goto(`${TRIP}/imports`);
  await expect(page.getByText("Gmail is not set up on this deployment.")).toBeVisible();
  await page.getByRole("button", { name: "Try sample emails" }).click();
  await expect(page.getByText("From five fictional sample emails")).toBeVisible();
  await expect(page.getByTestId("review-list").getByRole("listitem")).toHaveCount(4);
  await page.getByRole("button", { name: "Cancel" }).click();

  await page.getByRole("button", { name: "Try a sample bank feed" }).click();
  await page.getByLabel("Action for RIM NAM KITCHEN BANGKOK TH").selectOption("import");
  await page.getByLabel("Action for PHI PHI FERRY PHUKET TH").selectOption("replace");
  await page.getByRole("button", { name: "Save 5 transactions" }).click();

  const duplicates = page.getByRole("region", { name: "One possible duplicate in your expenses" });
  await expect(duplicates).toContainText("Rim Nam Kitchen");
  await duplicates.getByRole("button", { name: "Keep both" }).click();
  await expect(duplicates).toBeHidden();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Bank connection" })).toBeVisible();
  await expect(duplicates).toBeHidden();
});

test("bookings track what is owed and record payments", async ({ page }) => {
  await page.goto(`${TRIP}/bookings`);
  await page.getByRole("button", { name: "Add booking" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Booking", { exact: true }).fill("Cooking class");
  await dialog.getByLabel("Type").selectOption("activity");
  await dialog.getByLabel("Total price").fill("200");
  await dialog.getByRole("button", { name: "Add booking" }).click();
  const booking = page.getByRole("listitem").filter({ hasText: "Cooking class" });
  await expect(booking).toContainText("Still owedAED 200");
  await booking.getByRole("button", { name: "Record payment" }).click();
  await dialog.getByLabel("Date").fill("2026-07-12");
  await dialog.getByRole("button", { name: "Add expense" }).click();
  await expect(booking).toContainText("PaidAED 200");
  await expect(booking.getByRole("button", { name: "Record payment" })).toHaveCount(0);
});

test("reports export a CSV and the print view hides the controls", async ({ page }) => {
  await page.goto(`${TRIP}/reports`);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export 21 as CSV" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("summer-in-thailand-expenses.csv");
  const lines = readFileSync(await file.path(), "utf8").trim().split("\r\n");
  expect(lines).toHaveLength(22);
  expect(lines[0]).toContain("Amount (AED)");

  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("button", { name: "Print or save as PDF" })).toBeHidden();
  await expect(page.getByRole("article", { name: "Trip summary" })).toContainText("AED 4,000.00");
});

test("the demo can be reset", async ({ page }) => {
  await page.goto(TRIP);
  await addExpense(page, { merchant: "Temporary", amount: "100" });
  await expectTotals(page, { spent: "AED 4,100", remaining: "AED 900" });
  await page.goto("/app/settings");
  await page.getByRole("button", { name: "Reset demo data" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Reset demo data" }).click();
  await expect(page.getByText("Demo data restored")).toBeVisible();
  await page.goto(TRIP);
  await expectTotals(page, { spent: "AED 4,000", remaining: "AED 1,000" });
});

test("account pages and APIs are honest when nothing is configured", async ({ page, request }) => {
  await page.goto("/login");
  await expect(page.getByText("Accounts are not set up on this site.")).toBeVisible();
  expect((await request.get("/api/ledger")).status()).toBe(401);
  expect((await request.post("/api/ledger", { data: {} })).status()).toBe(403);
  expect((await request.get("/api/integrations/gmail/messages")).status()).toBe(404);
  expect(await (await request.get("/api/integrations")).json()).toEqual({ gmail: "unconfigured", bank: "unconfigured" });
});

test("the ROAM Card preview can be added, keeps its rewards after a reload, and can be removed", async ({ page }) => {
  await page.goto("/card");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("The ROAM Card");
  await expect(page.getByText("Applications are not open yet.")).toBeVisible();
  await page.getByRole("link", { name: "Try it in the demo" }).click();

  await page.getByRole("button", { name: "Add card" }).click();
  await expect(page.getByTestId("card-tier")).toHaveText("ROAM Plus");
  await expect(page.getByTestId("card-points")).toHaveText("10,000");
  await expect(page.getByTestId("card-cashback")).toHaveText("AED 271.45");
  await expect(page.getByTestId("card-spend")).toHaveText("AED 6,525.40");
  await expect(page.getByText("AED 8,474.60 more card spend to reach ROAM Pro.")).toBeVisible();

  // A new card payment raises the card spend.
  await page.goto(TRIP);
  await addExpense(page, { merchant: "Seafood dinner", amount: "200" });
  await page.goto("/app/card");
  await expect(page.getByTestId("card-spend")).toHaveText("AED 6,725.40");

  await page.reload();
  await expect(page.getByTestId("card-points")).toHaveText("10,000");
  await page.getByRole("button", { name: "Remove card" }).click();
  await expect(page.getByRole("button", { name: "Add card" })).toBeVisible();
});

test("bookings show a countdown, the trip in numbers, and a tip that shuffles", async ({ page }) => {
  await page.goto(`${TRIP}/bookings`);
  const upNext = page.getByRole("region", { name: "Up next" });
  // The demo trip is in July 2026, so after that the card says how long ago it ended.
  await expect(page.getByTestId("countdown")).toHaveText(/^(Ended (today|\d+ days? ago)|In \d+ days|Tomorrow|Today)$/);
  await expect(upNext).toContainText("9 nights booked · 1 flight · 1 activity");

  const tip = page.getByTestId("travel-tip");
  const first = await tip.textContent();
  await page.getByRole("button", { name: "Another tip" }).click();
  await expect(tip).not.toHaveText(first!);
});
