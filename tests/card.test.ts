import { describe, expect, it } from "vitest";
import { summarizeCard, tierFor, TIERS, WELCOME_POINTS } from "@/lib/card/rewards";
import { demo, tx, uuid } from "./helpers";

describe("ROAM Card rewards", () => {
  it("adds up the demo's card spending", () => {
    const { snapshot } = demo();
    const card = summarizeCard(snapshot);
    // Thailand AED 3,641.40 by card, Lisbon AED 2,884. Cash and pending items are left out.
    expect(card.spend).toBe(652_540);
    // Flights 1,650 + 2,380, hotels 620 + 275 + 504.
    expect(card.cashbackBase).toBe(542_900);
    expect(card.cashback).toBe(27_145);
    expect(card.points).toBe(WELCOME_POINTS);
    expect(card.tier.id).toBe("plus");
    expect(card.next).toEqual({ tier: TIERS[2], remaining: 847_460, percent: 15 });
  });

  it("gives cash back only on card-paid flights and hotels, less refunds", () => {
    const { snapshot } = demo();
    const card = summarizeCard({
      trips: snapshot.trips,
      transactions: [
        tx({ id: uuid(1), category: "flights", amountMinor: 100_000 }),
        tx({ id: uuid(2), category: "accommodation", amountMinor: 50_000, paymentMethod: "cash" }),
        tx({ id: uuid(3), category: "food", amountMinor: 20_000 }),
        tx({ id: uuid(4), category: "flights", amountMinor: 30_000, kind: "refund" }),
        tx({ id: uuid(5), category: "accommodation", amountMinor: 40_000, status: "pending" }),
      ],
    });
    expect(card.spend).toBe(90_000);
    expect(card.cashbackBase).toBe(70_000);
    expect(card.cashback).toBe(3_500);
  });

  it("leaves out trips that are not kept in AED", () => {
    const { snapshot, trip } = demo();
    const card = summarizeCard({
      trips: [{ ...trip, homeCurrency: "USD" }],
      transactions: [tx({ amountMinor: 100_000 })],
    });
    expect(card.spend).toBe(0);
    expect(card.skippedTrips).toBe(1);
    expect(summarizeCard({ trips: snapshot.trips, transactions: [] }).skippedTrips).toBe(0);
  });

  it("never goes below zero and starts at Lite", () => {
    const { snapshot } = demo();
    const card = summarizeCard({ trips: snapshot.trips, transactions: [tx({ kind: "refund", category: "flights" })] });
    expect(card.spend).toBe(0);
    expect(card.cashback).toBe(0);
    expect(card.tier.id).toBe("lite");
    expect(card.next?.percent).toBe(0);
  });

  it("moves up a level exactly at each threshold", () => {
    expect(tierFor(499_999).id).toBe("lite");
    expect(tierFor(500_000).id).toBe("plus");
    expect(tierFor(1_500_000).id).toBe("pro");
    const pro = summarizeCard({ trips: demo().snapshot.trips, transactions: [tx({ amountMinor: 2_000_000 })] });
    expect(pro.tier.id).toBe("pro");
    expect(pro.next).toBeNull();
  });
});
