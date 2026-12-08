import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SAMPLE_BANK_TRANSACTIONS } from "@/fixtures/sample-bank";
import { SAMPLE_EMAILS } from "@/fixtures/sample-gmail";
import { safeCell, transactionsToCsv } from "@/lib/finance/export";
import { applyMutation } from "@/lib/finance/ledger";
import { transactionSchema } from "@/lib/finance/schemas";
import { bankToBatch } from "@/lib/imports/bank";
import { CsvError, csvToBatch, detectMapping, parseCsv, parseDate, parseStatementAmount } from "@/lib/imports/csv";
import { compareTransactions, findSavedDuplicates, merchantSimilarity, resolveReview, reviewCandidates } from "@/lib/imports/duplicates";
import { emailsToBatch } from "@/lib/imports/email";
import { demo, tx, uuid } from "./helpers";

const rate = () => "0.11";
const read = (csv: string) => {
  const table = parseCsv(csv);
  return csvToBatch(table, detectMapping(table), "AED");
};

describe("CSV parsing", () => {
  it("reads the bundled sample statement and reports the bad row", () => {
    const batch = read(readFileSync("public/sample-statement.csv", "utf8"));
    expect(batch.candidates).toHaveLength(6);
    expect(batch.candidates[0]).toMatchObject({ date: "2026-07-11", amountMinor: 100_000, currency: "THB", kind: "expense" });
    expect(batch.candidates[5]).toMatchObject({ kind: "refund", amountMinor: 1_500, currency: "AED" });
    expect(batch.issues).toEqual([{ label: "Row 7", message: '"31/02/2026" is not a valid date' }]);
  });

  it("skips statement preamble, and reads semicolons and decimal commas", () => {
    const batch = read('Account;123\nOwner;Someone\n\nDate;Description;Amount\n13.07.2026;Cafe;"-1.234,50"\n14.07.2026;Return;20,00');
    expect(batch.candidates.map((c) => [c.kind, c.amountMinor])).toEqual([["expense", 123_450], ["refund", 2_000]]);
  });

  it("treats an all-positive amount column as spending and detects US dates", () => {
    const batch = read("Transaction Date,Description,Amount\n07/13/2026,Cafe,12.00\n07/02/2026,Taxi,8.00");
    expect(batch.candidates.map((c) => [c.kind, c.date])).toEqual([["expense", "2026-07-13"], ["expense", "2026-07-02"]]);
  });

  it("parses statement amounts", () => {
    expect(parseStatementAmount("(1,234.50)", "dot", "AED")).toBe(-123_450);
    expect(parseStatementAmount("AED 45.00 DR", "dot", "AED")).toBe(-4_500);
    expect(parseStatementAmount("12,00-", "comma", "EUR")).toBe(-1_200);
    expect(parseStatementAmount("n/a", "dot", "AED")).toBeNull();
    expect(parseStatementAmount("1.2.3", "dot", "AED")).toBeNull();
  });

  it("parses named months and timestamps", () => {
    expect(parseDate("5 Jul 2026", "dmy")).toBe("2026-07-05");
    expect(parseDate("Jul 5, 2026", "mdy")).toBe("2026-07-05");
    expect(parseDate("2026-07-05T10:20:00Z", "ymd")).toBe("2026-07-05");
    expect(parseDate("05/07/26", "dmy")).toBe("2026-07-05");
  });

  it("refuses files it cannot read safely", () => {
    expect(() => parseCsv("a,b,c\n1,2,3")).toThrow(CsvError);
    expect(() => parseCsv("Date,Description,Amount")).toThrow(CsvError);
    expect(() => parseCsv('Date,Description,Amount\n01/01/2026,"open,5')).toThrow(CsvError);
    expect(() => parseCsv(`Date,Description,Amount\n${"01/01/2026,x,1\n".repeat(2001)}`)).toThrow(CsvError);
  });

  it("cleans control and bidi characters out of descriptions", () => {
    const [row] = read("Date,Description,Amount\n01/07/2026,Ca‮fe\u0007 bar,5").candidates;
    expect(row.merchant).toBe("Ca fe bar");
  });
});

describe("email parsing", () => {
  const batch = emailsToBatch(SAMPLE_EMAILS, "gmail_sample");

  it("extracts receipts and leaves newsletters out", () => {
    expect(batch.candidates.map((c) => [c.merchant, c.amountMinor, c.currency, c.kind])).toEqual([
      ["Wayfarer Travel Insurance", 12_000, "AED", "expense"],
      ["Andaman Transfers", 65_000, "THB", "expense"],
      ["Siam Cooking Class", 9_500, "AED", "refund"],
      ["Harbour Cafe", 31_000, "THB", "expense"],
    ]);
    expect(batch.issues.map((i) => i.label)).toEqual(["Ten quiet beaches to visit this summer"]);
  });

  it("drops markup", () => {
    expect(JSON.stringify(batch)).not.toMatch(/<|onerror|script/);
  });

  it("handles a large hostile body quickly", () => {
    const started = performance.now();
    emailsToBatch([{ ...SAMPLE_EMAILS[0], body: "<script".repeat(20_000) }, { ...SAMPLE_EMAILS[0], body: "1".repeat(100_000) }], "gmail");
    expect(performance.now() - started).toBeLessThan(1500);
  });
});

describe("duplicates", () => {
  const { snapshot, trip } = demo();

  it("compares merchant names loosely", () => {
    expect(merchantSimilarity("RIM NAM KITCHEN BANGKOK TH", "Rim Nam Kitchen")).toBe(1);
    expect(merchantSimilarity("Phi Phi ferry", "Harbour Cafe")).toBe(0);
  });

  it("grades matches", () => {
    const a = tx();
    const level = (b: Partial<typeof a>) => compareTransactions(a, tx({ id: uuid(2), ...b }), "AED")?.level;
    expect(level({})).toBe("likely");
    expect(level({ date: "2026-07-15" })).toBe("likely");
    expect(level({ date: "2026-07-16" })).toBeUndefined();
    expect(level({ merchant: "Other place" })).toBe("possible");
    expect(level({ amountMinor: 10_001 })).toBeUndefined();
    expect(level({ kind: "refund" })).toBeUndefined();
    expect(level({ currency: "USD", fxRate: "3.6725", amountMinor: 2_723 })).toBe("possible");
  });

  it("trusts references from the same source", () => {
    const a = tx({ source: "csv", externalId: "A" });
    expect(compareTransactions(a, { ...a, id: uuid(2) }, "AED")?.level).toBe("exact");
    expect(compareTransactions(a, { ...a, id: uuid(2), externalId: "B" }, "AED")).toBeNull();
  });

  it("flags the sample feed rows that repeat demo records", () => {
    const { candidates } = bankToBatch(SAMPLE_BANK_TRANSACTIONS, "bank_sample");
    const rows = reviewCandidates(candidates, snapshot.transactions, trip, rate);
    expect(rows.map((r) => r.suggested)).toEqual(["skip", "skip", "import", "import", "import"]);
    expect(rows[0].existing?.merchant).toBe("Rim Nam Kitchen");
  });

  it("finds every row again when the same source is imported twice", () => {
    const { candidates } = bankToBatch(SAMPLE_BANK_TRANSACTIONS, "bank_sample");
    let n = 500;
    const first = reviewCandidates(candidates, snapshot.transactions, trip, rate).map((r) => ({ ...r, resolution: r.suggested }));
    const transactions = resolveReview(first, trip, rate, () => uuid(n++), "2026-07-20T00:00:00.000Z");
    expect(transactions.every((t) => transactionSchema.safeParse(t).success)).toBe(true);
    const next = applyMutation(snapshot, { type: "transactions.import", transactions });
    expect(reviewCandidates(candidates, next.transactions, trip, rate).every((r) => r.suggested === "skip")).toBe(true);
  });

  it("replaces a saved row without losing its links or notes", () => {
    const { candidates } = bankToBatch([{ id: "x", date: "2026-07-15", description: "KATA PALMS GUESTHOUSE", amount: "2500", currency: "THB", direction: "debit", pending: false }], "bank_sample");
    const [row] = reviewCandidates(candidates, snapshot.transactions, trip, rate);
    const [result] = resolveReview([{ ...row, resolution: "replace" }], trip, rate, () => uuid(1), "");
    expect(result).toMatchObject({ id: row.existing!.id, bookingId: row.existing!.bookingId, date: "2026-07-15", externalId: "x" });
  });

  it("never matches one saved row to two incoming rows", () => {
    const one = SAMPLE_BANK_TRANSACTIONS[0];
    const { candidates } = bankToBatch([one, { ...one, id: "again" }], "bank_sample");
    const rows = reviewCandidates(candidates, snapshot.transactions, trip, rate);
    expect(rows.filter((r) => r.existing)).toHaveLength(1);
  });

  it("finds saved duplicates until they are dismissed", () => {
    const list = [tx(), tx({ id: uuid(2) })];
    expect(findSavedDuplicates(trip, list, [])).toHaveLength(1);
    expect(findSavedDuplicates(trip, list, [{ tripId: trip.id, a: uuid(1), b: uuid(2) }])).toHaveLength(0);
    expect(findSavedDuplicates(trip, snapshot.transactions, [])).toHaveLength(0);
  });
});

describe("CSV export", () => {
  it("neutralises formulas in text cells", () => {
    for (const bad of ["=1+1", "+1", "-1", "@SUM(A1)", "\t=1", "  =1"]) expect(safeCell(bad)).toBe(`'${bad}`);
    expect(safeCell("Cafe = nice")).toBe("Cafe = nice");
  });

  it("exports rows that can be imported again", () => {
    const { snapshot, trip } = demo();
    const mine = snapshot.transactions.filter((t) => t.tripId === trip.id);
    const csv = transactionsToCsv(trip, [...mine, tx({ merchant: "=HYPERLINK(1)", date: "2026-07-18" })]);
    expect(csv).toContain("'=HYPERLINK(1)");
    const batch = read(csv);
    expect(batch.issues).toEqual([]);
    expect(batch.candidates).toHaveLength(mine.length + 1);
    expect(batch.candidates.filter((c) => c.kind === "refund")).toHaveLength(2);
    expect(batch.candidates.some((c) => c.merchant === "=HYPERLINK(1)")).toBe(true);
  });
});
