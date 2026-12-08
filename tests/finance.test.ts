import { describe, expect, it } from "vitest";
import { bookingPayment, spendTimeline, summarizeTrip } from "@/lib/finance/calculations";
import { indicativeRate } from "@/lib/finance/currency";
import { daysBetween, isIsoDate } from "@/lib/finance/dates";
import { applyMutation, LedgerError } from "@/lib/finance/ledger";
import { convertMinor, formatMoney, isValidRate, parseAmount, toDecimal } from "@/lib/finance/money";
import { snapshotSchema } from "@/lib/finance/schemas";
import { demo, tx, uuid } from "./helpers";

describe("money", () => {
  it("parses decimals by currency exponent", () => {
    expect(parseAmount("1,234.5", "AED")).toBe(123_450);
    expect(parseAmount("0.29", "USD")).toBe(29);
    expect(parseAmount("1500", "JPY")).toBe(1500);
    expect(parseAmount("1.234", "KWD")).toBe(1234);
    expect(parseAmount("1.10", "AED")).toBe(110);
  });

  it("rejects text it would have to guess at", () => {
    for (const bad of ["", "abc", "1.234", "1,23", "12,3456", "1e5", "--5", "99999999999999"]) {
      expect(parseAmount(bad, "AED"), bad).toBeNull();
    }
    expect(parseAmount("10.5", "JPY")).toBeNull();
  });

  it("round-trips decimals", () => {
    expect(toDecimal(5, "AED")).toBe("0.05");
    expect(toDecimal(-123_450, "AED")).toBe("-1234.50");
    expect(toDecimal(1500, "JPY")).toBe("1500");
    expect(toDecimal(7, "KWD")).toBe("0.007");
  });

  it("converts exactly, rounding half away from zero", () => {
    expect(convertMinor(40_000, "THB", "AED", "0.11")).toBe(4_400);
    expect(convertMinor(1500, "JPY", "AED", "0.024")).toBe(3_600);
    expect(convertMinor(1000, "KWD", "AED", "11.95")).toBe(1_195);
    expect(convertMinor(1, "USD", "AED", "0.5")).toBe(1);
    expect(convertMinor(-1, "USD", "AED", "0.5")).toBe(-1);
    // 1.005 * 100 is 100.49999999999999 in floating point.
    expect(convertMinor(100, "USD", "AED", "1.005")).toBe(101);
  });

  it("validates rates", () => {
    expect(isValidRate("0.11")).toBe(true);
    for (const bad of ["0", "0.000", "-1", "1e3", "", "abc", "1."]) expect(isValidRate(bad), bad).toBe(false);
    expect(() => convertMinor(100, "USD", "AED", "0")).toThrow();
  });

  it("always suggests a valid rate", () => {
    expect(indicativeRate("AED", "AED")).toBe("1");
    expect(indicativeRate("THB", "AED")).toBe("0.11");
    expect(isValidRate(indicativeRate("VND", "KWD"))).toBe(true);
    expect(isValidRate(indicativeRate("KWD", "VND"))).toBe(true);
  });

  it("formats for display", () => {
    expect(formatMoney(400_000, "AED", { trim: true })).toBe("AED 4,000");
    expect(formatMoney(-2_640, "AED")).toBe("−AED 26.40");
  });
});

describe("dates", () => {
  it("rejects impossible dates", () => {
    expect(isIsoDate("2028-02-29")).toBe(true);
    expect(isIsoDate("2026-02-29")).toBe(false);
    expect(isIsoDate("2026-13-01")).toBe(false);
    expect(daysBetween("2026-07-10", "2026-07-19")).toBe(9);
  });
});

describe("demo trip", () => {
  it("adds up to the published figures from its transactions", () => {
    const { snapshot, trip } = demo();
    const s = summarizeTrip(trip, snapshot.transactions);
    expect(s.budget).toBe(500_000);
    expect(s.spent).toBe(400_000);
    expect(s.remaining).toBe(100_000);
    expect(s.percentUsed).toBe(80);
    expect(s.phases).toEqual({ before: 290_000, during: 110_000, after: 0 });
    expect(s.allocated).toBe(500_000);
  });

  it("is internally consistent", () => {
    const { snapshot, trip } = demo();
    expect(snapshotSchema.safeParse(snapshot).success).toBe(true);
    const s = summarizeTrip(trip, snapshot.transactions);
    const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
    expect(sum(s.categories.map((c) => c.spent))).toBe(s.spent);
    expect(sum(Object.values(s.methods))).toBe(s.spent);
    expect(sum(s.currencies.map((c) => c.home))).toBe(s.spent);
    expect(spendTimeline(trip, snapshot.transactions).at(-1)!.total).toBe(s.spent);
  });

  it("passes the same rules as user changes", () => {
    const { snapshot } = demo();
    for (const transaction of snapshot.transactions) {
      expect(() => applyMutation(snapshot, { type: "transaction.save", transaction })).not.toThrow();
    }
  });
});

describe("summaries", () => {
  const { trip } = demo();

  it("keeps pending payments and refunds out of spent", () => {
    const s = summarizeTrip(trip, [
      tx({ amountMinor: 100_000 }),
      tx({ id: uuid(2), amountMinor: 20_000, status: "pending" }),
      tx({ id: uuid(3), amountMinor: 5_000, status: "pending", kind: "refund" }),
    ]);
    expect(s.spent).toBe(100_000);
    expect(s.pendingPayments).toBe(20_000);
    expect(s.pendingRefunds).toBe(5_000);
    expect(s.available).toBe(380_000);
  });

  it("books a linked refund against the original phase and category", () => {
    const s = summarizeTrip(trip, [
      tx({ date: "2026-06-01", category: "flights" }),
      tx({ id: uuid(2), kind: "refund", refundOfId: uuid(1), amountMinor: 4_000, date: "2026-08-01", category: "other" }),
    ]);
    expect(s.phases).toEqual({ before: 6_000, during: 0, after: 0 });
    expect(s.categories.find((c) => c.category === "flights")!.spent).toBe(6_000);
  });

  it("handles overspending and empty trips", () => {
    expect(summarizeTrip(trip, [tx({ amountMinor: 600_000 })])).toMatchObject({ remaining: -100_000, percentUsed: 120 });
    expect(summarizeTrip(trip, [])).toMatchObject({ spent: 0, percentUsed: 0 });
    expect(spendTimeline(trip, [])).toHaveLength(2);
  });

  it("treats the first and last day as part of the trip", () => {
    const s = summarizeTrip(trip, [
      tx({ date: trip.startDate }), tx({ id: uuid(2), date: trip.endDate }), tx({ id: uuid(3), date: "2026-07-20" }),
    ]);
    expect(s.phases).toEqual({ before: 0, during: 20_000, after: 10_000 });
  });

  it("tracks what is still owed on a booking", () => {
    const { snapshot } = demo();
    const lisbonStay = snapshot.bookings.find((b) => b.title === "Alfama Rooftop Rooms")!;
    expect(bookingPayment(lisbonStay, snapshot.transactions)).toEqual({ paid: 12_000, pending: 0, outstanding: 42_000 });
    const tour = snapshot.bookings.find((b) => b.type === "activity")!;
    expect(bookingPayment(tour, snapshot.transactions).outstanding).toBe(0);
  });
});

describe("ledger rules", () => {
  const { snapshot, trip } = demo();
  const save = (transaction: ReturnType<typeof tx>) => applyMutation(snapshot, { type: "transaction.save", transaction });
  const tour = snapshot.transactions.find((t) => t.merchant.includes("Island Day Tour") && t.kind === "expense")!;

  it("rejects refunds above the original expense", () => {
    const refund = { kind: "refund" as const, refundOfId: tour.id };
    expect(() => save(tx({ ...refund, amountMinor: 20_000 }))).not.toThrow();
    expect(() => save(tx({ ...refund, amountMinor: 20_001 }))).toThrow(LedgerError);
  });

  it("rejects shrinking an expense below its refunds", () => {
    expect(() => save({ ...tour, amountMinor: 5_999 })).toThrow(LedgerError);
    expect(() => save({ ...tour, kind: "refund" })).toThrow(LedgerError);
  });

  it("rejects unknown trips, foreign links and a home-currency rate other than 1", () => {
    expect(() => save(tx({ tripId: uuid(99) }))).toThrow(LedgerError);
    expect(() => save(tx({ bookingId: uuid(99) }))).toThrow(LedgerError);
    expect(() => save(tx({ fxRate: "2" }))).toThrow(LedgerError);
  });

  it("locks the home currency once there are transactions", () => {
    expect(() => applyMutation(snapshot, { type: "trip.save", trip: { ...trip, homeCurrency: "USD" } })).toThrow(LedgerError);
  });

  it("deletes refunds with their expense, and everything with a trip", () => {
    const after = applyMutation(snapshot, { type: "transaction.delete", id: tour.id });
    expect(after.transactions).toHaveLength(snapshot.transactions.length - 2);
    const gone = applyMutation(snapshot, { type: "trip.delete", id: trip.id });
    expect([...gone.transactions, ...gone.bookings].some((x) => x.tripId === trip.id)).toBe(false);
    expect(gone.trips).toHaveLength(1);
  });

  it("keeps payments when a booking is deleted", () => {
    const after = applyMutation(snapshot, { type: "booking.delete", id: tour.bookingId! });
    expect(after.transactions).toHaveLength(snapshot.transactions.length);
    expect(after.transactions.some((t) => t.bookingId === tour.bookingId)).toBe(false);
  });

  it("imports all rows or none", () => {
    const transactions = [tx(), tx({ id: uuid(2), tripId: uuid(99) })];
    expect(() => applyMutation(snapshot, { type: "transactions.import", transactions })).toThrow(LedgerError);
    expect(snapshot.transactions.some((t) => t.id === uuid(1))).toBe(false);
  });
});
