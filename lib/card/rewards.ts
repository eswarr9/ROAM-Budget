import { signedHomeAmount } from "@/lib/finance/calculations";
import type { Category, CurrencyCode, Snapshot } from "@/types";

/*
 * ROAM Card rewards, a preview. There is no real card yet: these rules show
 * what the card would earn from the spending already in the ledger.
 *  - The card is billed in AED, so only trips kept in AED count.
 *  - Card spend = settled card payments minus settled card refunds.
 *  - Cash back = CASHBACK_PERCENT of card spend on flights and accommodation.
 *  - Points    = WELCOME_POINTS, given once when the card is added.
 *  - The level comes from total card spend: more spending unlocks more offers.
 * Every figure here is an example until the card's real terms are agreed.
 */

export const CARD_CURRENCY: CurrencyCode = "AED";
export const WELCOME_POINTS = 10_000;
export const CASHBACK_PERCENT = 5;
export const CASHBACK_CATEGORIES: readonly Category[] = ["flights", "accommodation"];

export type TierId = "lite" | "plus" | "pro";

export interface Tier {
  id: TierId;
  name: string;
  /** Card spend needed to reach this level, in AED minor units. */
  minSpend: number;
  perks: string[];
}

export const TIERS: readonly Tier[] = [
  {
    id: "lite",
    name: "ROAM Lite",
    minSpend: 0,
    perks: [`${CASHBACK_PERCENT}% cash back on flights and hotels`, `${WELCOME_POINTS.toLocaleString("en-GB")} welcome points`, "Everyday travel offers"],
  },
  {
    id: "plus",
    name: "ROAM Plus",
    minSpend: 500_000,
    perks: ["Everything in Lite", "Hotel and activity vouchers", "Better partner discounts"],
  },
  {
    id: "pro",
    name: "ROAM Pro",
    minSpend: 1_500_000,
    perks: ["Everything in Plus", "The biggest vouchers", "First pick of new offers"],
  },
];

export interface Offer {
  title: string;
  detail: string;
  tier: TierId;
}

/** Sample offers with fictional partners. */
export const SAMPLE_OFFERS: readonly Offer[] = [
  { title: "10% off airport transfers", detail: "Skyline Rides, any airport", tier: "lite" },
  { title: "Free travel SIM, 5 GB", detail: "Nomad eSIM, one per trip", tier: "lite" },
  { title: "AED 100 hotel voucher", detail: "On stays of three nights or more", tier: "plus" },
  { title: "2 for 1 city tours", detail: "Wander Tours, 40 cities", tier: "plus" },
  { title: "AED 300 flight voucher", detail: "On return flights over AED 2,000", tier: "pro" },
  { title: "Lounge pass, twice a year", detail: "Sky Lounge network", tier: "pro" },
];

export function tierRank(id: TierId): number {
  return TIERS.findIndex((t) => t.id === id);
}

export function tierFor(spend: number): Tier {
  return TIERS.findLast((t) => spend >= t.minSpend) ?? TIERS[0];
}

export interface CardSummary {
  /** Net card spend in AED minor units. */
  spend: number;
  /** Net card spend on flights and accommodation. */
  cashbackBase: number;
  cashback: number;
  points: number;
  tier: Tier;
  next: { tier: Tier; remaining: number; percent: number } | null;
  /** Trips left out because they are not kept in AED. */
  skippedTrips: number;
}

export function summarizeCard(snapshot: Pick<Snapshot, "trips" | "transactions">): CardSummary {
  const trips = new Map(snapshot.trips.filter((t) => t.homeCurrency === CARD_CURRENCY).map((t) => [t.id, t]));
  let spend = 0;
  let cashbackBase = 0;
  for (const tx of snapshot.transactions) {
    const trip = trips.get(tx.tripId);
    if (!trip || tx.paymentMethod !== "card" || tx.status !== "settled") continue;
    const amount = signedHomeAmount(tx, trip);
    spend += amount;
    if (CASHBACK_CATEGORIES.includes(tx.category)) cashbackBase += amount;
  }
  spend = Math.max(0, spend);
  cashbackBase = Math.max(0, cashbackBase);

  const tier = tierFor(spend);
  const nextTier = TIERS[tierRank(tier.id) + 1];
  const next = nextTier
    ? {
        tier: nextTier,
        remaining: nextTier.minSpend - spend,
        percent: Math.floor(((spend - tier.minSpend) / (nextTier.minSpend - tier.minSpend)) * 100),
      }
    : null;

  return {
    spend,
    cashbackBase,
    cashback: Math.floor((cashbackBase * CASHBACK_PERCENT) / 100),
    points: WELCOME_POINTS,
    tier,
    next,
    skippedTrips: snapshot.trips.length - trips.size,
  };
}

/**
 * The bank that issues the card. Leave it null until the bank has agreed in writing
 * to be named: the site then says "a partner bank" instead.
 */
export const CARD_ISSUER: string | null = null;
