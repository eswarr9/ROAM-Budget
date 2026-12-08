import type { Booking, Category, CurrencyCode, PaymentMethod, Transaction, Trip } from "@/types";
import { CATEGORY_KEYS } from "./categories";
import { addDays, daysBetween } from "./dates";
import { convertMinor, percentOf } from "./money";

/*
 * Financial rules, in one place:
 *  - Spent      = settled expenses minus settled refunds, in the home currency.
 *  - Pending    = payments not yet settled. They never count as spent.
 *  - Remaining  = budget minus spent. Available = remaining minus pending payments.
 *  - Each transaction is converted once, with its own saved rate, then summed.
 *  - A refund linked to an expense reduces that expense's category and trip
 *    phase, whatever date the refund arrives on.
 */

export type Phase = "before" | "during" | "after";

export function homeAmount(tx: Pick<Transaction, "amountMinor" | "currency" | "fxRate">, trip: Trip): number {
  return convertMinor(tx.amountMinor, tx.currency, trip.homeCurrency, tx.fxRate);
}

/** Positive for spending, negative for money coming back. */
export function signedHomeAmount(tx: Transaction, trip: Trip): number {
  const amount = homeAmount(tx, trip);
  return tx.kind === "refund" ? -amount : amount;
}

export function phaseOf(date: string, trip: Pick<Trip, "startDate" | "endDate">): Phase {
  if (date < trip.startDate) return "before";
  return date > trip.endDate ? "after" : "during";
}

export interface CategorySummary {
  category: Category;
  budget: number;
  spent: number;
  pending: number;
  remaining: number;
  percent: number | null;
}

export interface CurrencySummary {
  currency: CurrencyCode;
  /** Net settled amount in the original currency. */
  original: number;
  home: number;
}

export interface TripSummary {
  budget: number;
  spent: number;
  grossSpent: number;
  refunded: number;
  remaining: number;
  available: number;
  pendingPayments: number;
  pendingRefunds: number;
  percentUsed: number | null;
  phases: Record<Phase, number>;
  methods: Record<PaymentMethod, number>;
  categories: CategorySummary[];
  currencies: CurrencySummary[];
  allocated: number;
  unallocated: number;
  tripDays: number;
  /** Average per trip day of spending dated during the trip. */
  dailyAverage: number;
  transactionCount: number;
}

export function summarizeTrip(trip: Trip, all: Transaction[]): TripSummary {
  const transactions = all.filter((t) => t.tripId === trip.id);
  const byId = new Map(transactions.map((t) => [t.id, t]));
  const phases: TripSummary["phases"] = { before: 0, during: 0, after: 0 };
  const methods: TripSummary["methods"] = { card: 0, cash: 0, bank_transfer: 0 };
  const spentBy = new Map<Category, number>();
  const pendingBy = new Map<Category, number>();
  const currencies = new Map<CurrencyCode, CurrencySummary>();
  let grossSpent = 0;
  let refunded = 0;
  let pendingPayments = 0;
  let pendingRefunds = 0;

  for (const tx of transactions) {
    const amount = homeAmount(tx, trip);
    const origin = (tx.refundOfId && byId.get(tx.refundOfId)) || tx;

    if (tx.status === "pending") {
      if (tx.kind === "refund") pendingRefunds += amount;
      else {
        pendingPayments += amount;
        pendingBy.set(tx.category, (pendingBy.get(tx.category) ?? 0) + amount);
      }
      continue;
    }

    const signed = tx.kind === "refund" ? -amount : amount;
    if (tx.kind === "refund") refunded += amount;
    else grossSpent += amount;
    phases[phaseOf(origin.date, trip)] += signed;
    methods[tx.paymentMethod] += signed;
    spentBy.set(origin.category, (spentBy.get(origin.category) ?? 0) + signed);

    const entry = currencies.get(tx.currency) ?? { currency: tx.currency, original: 0, home: 0 };
    entry.original += tx.kind === "refund" ? -tx.amountMinor : tx.amountMinor;
    entry.home += signed;
    currencies.set(tx.currency, entry);
  }

  const spent = grossSpent - refunded;
  const categories = CATEGORY_KEYS.map((category): CategorySummary => {
    const budget = trip.categoryBudgets[category] ?? 0;
    const used = spentBy.get(category) ?? 0;
    return {
      category,
      budget,
      spent: used,
      pending: pendingBy.get(category) ?? 0,
      remaining: budget - used,
      percent: percentOf(used, budget),
    };
  });
  const allocated = categories.reduce((sum, c) => sum + c.budget, 0);
  const tripDays = daysBetween(trip.startDate, trip.endDate) + 1;

  return {
    budget: trip.budgetMinor,
    spent,
    grossSpent,
    refunded,
    remaining: trip.budgetMinor - spent,
    available: trip.budgetMinor - spent - pendingPayments,
    pendingPayments,
    pendingRefunds,
    percentUsed: percentOf(spent, trip.budgetMinor),
    phases,
    methods,
    categories,
    currencies: [...currencies.values()].sort((a, b) => b.home - a.home),
    allocated,
    unallocated: trip.budgetMinor - allocated,
    tripDays,
    dailyAverage: Math.round(phases.during / tripDays),
    transactionCount: transactions.length,
  };
}

export interface TimelinePoint {
  date: string;
  /** Days relative to departure; 0 is the first trip day. */
  day: number;
  total: number;
  items: { merchant: string; amount: number }[];
}

/** Running settled total, one point per day that has movement, plus departure and return. */
export function spendTimeline(trip: Trip, all: Transaction[]): TimelinePoint[] {
  const days = new Map<string, TimelinePoint["items"]>([[trip.startDate, []], [trip.endDate, []]]);
  for (const tx of all) {
    if (tx.tripId !== trip.id || tx.status !== "settled") continue;
    const items = days.get(tx.date) ?? [];
    items.push({ merchant: tx.merchant, amount: signedHomeAmount(tx, trip) });
    days.set(tx.date, items);
  }
  const dates = [...days.keys()].sort();
  const points: TimelinePoint[] = [];
  let total = 0;
  if (days.get(dates[0])!.length > 0) {
    const date = addDays(dates[0], -1);
    points.push({ date, day: daysBetween(trip.startDate, date), total: 0, items: [] });
  }
  for (const date of dates) {
    const items = days.get(date)!;
    total += items.reduce((sum, i) => sum + i.amount, 0);
    points.push({ date, day: daysBetween(trip.startDate, date), total, items });
  }
  return points;
}

/** Amount of `expense` (in its own currency) not yet covered by refunds. */
export function refundableMinor(expense: Transaction, all: Transaction[], excludeId?: string): number {
  return all.reduce(
    (left, tx) => (tx.refundOfId === expense.id && tx.id !== excludeId ? left - tx.amountMinor : left),
    expense.amountMinor,
  );
}

export interface BookingPayment {
  paid: number;
  pending: number;
  outstanding: number;
}

/** Payments linked to a booking. Only payments in the booking's own currency reduce what is owed. */
export function bookingPayment(booking: Booking, all: Transaction[]): BookingPayment {
  let paid = 0;
  let pending = 0;
  for (const tx of all) {
    if (tx.bookingId !== booking.id || tx.currency !== booking.currency) continue;
    const signed = tx.kind === "refund" ? -tx.amountMinor : tx.amountMinor;
    if (tx.status === "settled") paid += signed;
    else pending += signed;
  }
  const outstanding = booking.status === "cancelled" ? 0 : Math.max(0, booking.amountMinor - paid - pending);
  return { paid, pending, outstanding };
}
