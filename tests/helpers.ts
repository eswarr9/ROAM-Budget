import { createDemoSnapshot, THAILAND_ID } from "@/fixtures/demo";
import type { Transaction } from "@/types";

export const uuid = (n: number) => `10000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

export function demo() {
  const snapshot = createDemoSnapshot();
  const trip = snapshot.trips.find((t) => t.id === THAILAND_ID)!;
  return { snapshot, trip };
}

export function tx(overrides: Partial<Transaction> = {}): Transaction {
  return {
    id: uuid(1),
    tripId: THAILAND_ID,
    kind: "expense",
    merchant: "Test merchant",
    category: "other",
    amountMinor: 10_000,
    currency: "AED",
    fxRate: "1",
    date: "2026-07-12",
    paymentMethod: "card",
    status: "settled",
    notes: "",
    refundOfId: null,
    bookingId: null,
    source: "manual",
    externalId: null,
    createdAt: "2026-07-12T10:00:00.000Z",
    ...overrides,
  };
}
