import { daysBetween } from "@/lib/finance/dates";
import { convertMinor } from "@/lib/finance/money";
import type { CurrencyCode, DismissedPair, Transaction, Trip } from "@/types";
import { toTransaction, type Candidate } from "./candidate";

export type MatchLevel = "exact" | "likely" | "possible";
export type Resolution = "import" | "skip" | "replace";

export interface Match {
  level: MatchLevel;
  reason: string;
}

type RateFor = (currency: CurrencyCode) => string;

/** Card networks usually post within a few days of the purchase. */
const POSTING_WINDOW_DAYS = 3;

function tokens(merchant: string): Set<string> {
  const words = merchant.normalize("NFKD").toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  return new Set(words.filter((w) => w.length > 2 && !/^\d+$/.test(w)));
}

/** Share of the shorter name's words found in the longer one, 0 to 1. */
export function merchantSimilarity(a: string, b: string): number {
  const [x, y] = [tokens(a), tokens(b)].sort((p, q) => p.size - q.size);
  if (x.size === 0) return a.trim().toLowerCase() === b.trim().toLowerCase() ? 1 : 0;
  return [...x].filter((w) => y.has(w)).length / x.size;
}

function compareValue(a: Transaction, b: Transaction, home: CurrencyCode): "same" | "close" | null {
  if (a.currency === b.currency) return a.amountMinor === b.amountMinor ? "same" : null;
  const x = convertMinor(a.amountMinor, a.currency, home, a.fxRate);
  const y = convertMinor(b.amountMinor, b.currency, home, b.fxRate);
  return Math.abs(x - y) * 50 <= Math.max(x, y) ? "close" : null; // within 2%, for rate differences
}

export function compareTransactions(a: Transaction, b: Transaction, home: CurrencyCode): Match | null {
  if (a.kind !== b.kind) return null;
  const value = compareValue(a, b, home);
  if (!value) return null;
  if (a.source === b.source && a.externalId && b.externalId) {
    // The source's own references settle it either way.
    return a.externalId === b.externalId ? { level: "exact", reason: "Same reference and amount" } : null;
  }
  const gap = Math.abs(daysBetween(a.date, b.date));
  if (gap > POSTING_WINDOW_DAYS) return null;
  const when = gap === 0 ? "same day" : gap === 1 ? "1 day apart" : `${gap} days apart`;
  const similar = merchantSimilarity(a.merchant, b.merchant) >= 0.6;
  if (similar && value === "same") return { level: "likely", reason: `Same amount, similar name, ${when}` };
  if (similar) return { level: "possible", reason: `Similar name and converted value, ${when}` };
  if (value === "same" && gap <= 1) return { level: "possible", reason: `Same amount, ${when}` };
  return null;
}

const RANK: Record<MatchLevel, number> = { exact: 3, likely: 2, possible: 1 };

export interface ReviewRow {
  candidate: Candidate;
  match: Match | null;
  /** The saved transaction this row matches; null when the match is another row in the same import. */
  existing: Transaction | null;
  suggested: Resolution;
}

/** Match each candidate to at most one saved transaction, and each saved transaction to at most one candidate. */
export function reviewCandidates(
  candidates: Candidate[],
  all: Transaction[],
  trip: Trip,
  rateFor: RateFor,
): ReviewRow[] {
  const saved = all.filter((t) => t.tripId === trip.id);
  const incoming = candidates.map((c) => toTransaction(c, trip, rateFor(c.currency), "", ""));
  const pairs = incoming.flatMap((tx, index) =>
    saved.flatMap((existing) => {
      const match = compareTransactions(tx, existing, trip.homeCurrency);
      return match ? [{ index, existing, match }] : [];
    }),
  );
  pairs.sort((a, b) => RANK[b.match.level] - RANK[a.match.level] || a.index - b.index);
  const matched = new Map<number, (typeof pairs)[number]>();
  const taken = new Set<string>();
  for (const pair of pairs) {
    if (matched.has(pair.index) || taken.has(pair.existing.id)) continue;
    matched.set(pair.index, pair);
    taken.add(pair.existing.id);
  }

  return candidates.map((candidate, index) => {
    const pair = matched.get(index);
    let match = pair?.match ?? null;
    for (let i = 0; i < index && !match; i++) {
      const repeat = compareTransactions(incoming[index], incoming[i], trip.homeCurrency);
      if (repeat && repeat.level !== "possible") {
        match = { level: repeat.level, reason: `Repeats another row in this import. ${repeat.reason}` };
      }
    }
    return {
      candidate,
      match,
      existing: pair?.existing ?? null,
      suggested: match && match.level !== "possible" ? "skip" : "import",
    };
  });
}

/** Turn reviewed rows into transactions to save. Replacing keeps the saved row's id, category, notes and links. */
export function resolveReview(
  rows: (ReviewRow & { resolution: Resolution })[],
  trip: Trip,
  rateFor: RateFor,
  newId: () => string,
  now: string,
): Transaction[] {
  return rows.flatMap(({ candidate, existing, resolution }) => {
    if (resolution === "skip") return [];
    const rate = rateFor(candidate.currency);
    if (resolution === "import" || !existing) return [toTransaction(candidate, trip, rate, newId(), now)];
    return [
      {
        ...toTransaction(candidate, trip, rate, existing.id, existing.createdAt),
        category: existing.category,
        paymentMethod: existing.paymentMethod,
        notes: existing.notes,
        refundOfId: existing.refundOfId,
        bookingId: existing.bookingId,
      },
    ];
  });
}

export interface DuplicatePair extends Match {
  first: Transaction;
  second: Transaction;
}

/** Pairs already in the ledger that look like the same payment, minus those the user dismissed. */
export function findSavedDuplicates(trip: Trip, all: Transaction[], dismissed: DismissedPair[]): DuplicatePair[] {
  const ignore = new Set(dismissed.map((p) => `${p.a}|${p.b}`));
  const list = all.filter((t) => t.tripId === trip.id).sort((a, b) => a.date.localeCompare(b.date));
  const result: DuplicatePair[] = [];
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      if (daysBetween(list[i].date, list[j].date) > POSTING_WINDOW_DAYS) break;
      const match = compareTransactions(list[i], list[j], trip.homeCurrency);
      if (!match || match.level === "possible") continue;
      const [a, b] = [list[i].id, list[j].id].sort();
      if (!ignore.has(`${a}|${b}`)) result.push({ ...match, first: list[i], second: list[j] });
    }
  }
  return result;
}
