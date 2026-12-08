import type { Booking, Mutation, Snapshot, Transaction } from "@/types";
import { refundableMinor } from "./calculations";
import { convertMinor } from "./money";

/** A change that is well-formed but breaks a ledger rule. The message is safe to show. */
export class LedgerError extends Error {}

export const EMPTY_SNAPSHOT: Snapshot = { trips: [], transactions: [], bookings: [], dismissedPairs: [] };

function upsert<T extends { id: string }>(list: T[], item: T): T[] {
  return list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item];
}

function checkTransaction(tx: Transaction, state: Snapshot, all: Transaction[], bookings: Map<string, Booking>) {
  const trip = state.trips.find((t) => t.id === tx.tripId);
  if (!trip) throw new LedgerError("That trip no longer exists.");
  const previous = state.transactions.find((t) => t.id === tx.id);
  if (previous && previous.tripId !== tx.tripId) {
    throw new LedgerError("A transaction cannot be moved to another trip.");
  }
  if (tx.currency === trip.homeCurrency && Number(tx.fxRate) !== 1) {
    throw new LedgerError(`The rate must be 1 for ${trip.homeCurrency} transactions.`);
  }
  try {
    convertMinor(tx.amountMinor, tx.currency, trip.homeCurrency, tx.fxRate);
  } catch {
    throw new LedgerError("That amount is too large to convert.");
  }
  if (tx.bookingId && bookings.get(tx.bookingId)?.tripId !== tx.tripId) {
    throw new LedgerError("The linked booking does not belong to this trip.");
  }
  if (tx.refundOfId) {
    if (tx.kind !== "refund") throw new LedgerError("Only a refund can be linked to an expense.");
    const original = all.find((t) => t.id === tx.refundOfId);
    if (!original || original.kind !== "expense" || original.tripId !== tx.tripId) {
      throw new LedgerError("The refunded expense was not found in this trip.");
    }
    if (original.currency !== tx.currency) {
      throw new LedgerError("A linked refund must use the same currency as the expense.");
    }
    if (refundableMinor(original, all) < 0) {
      throw new LedgerError("Refunds cannot add up to more than the original expense.");
    }
  }
  const refunds = all.filter((t) => t.refundOfId === tx.id);
  if (refunds.length > 0) {
    if (tx.kind !== "expense" || refunds.some((r) => r.currency !== tx.currency)) {
      throw new LedgerError("This expense has refunds linked to it, so its type and currency cannot change.");
    }
    if (refundableMinor(tx, all) < 0) {
      throw new LedgerError("The amount cannot be lower than the refunds already recorded against it.");
    }
  }
}

function saveTransactions(state: Snapshot, incoming: Transaction[]): Snapshot {
  const updates = new Map(incoming.map((t) => [t.id, t]));
  if (updates.size !== incoming.length) throw new LedgerError("The same transaction appears twice in this import.");
  const known = new Set(state.transactions.map((t) => t.id));
  const transactions = [
    ...state.transactions.map((t) => updates.get(t.id) ?? t),
    ...incoming.filter((t) => !known.has(t.id)),
  ];
  const bookings = new Map(state.bookings.map((b) => [b.id, b]));
  for (const tx of incoming) checkTransaction(tx, state, transactions, bookings);
  return { ...state, transactions };
}

/**
 * Apply one change to a ledger. Pure and shared: the browser runs it against
 * localStorage, the server runs it against the signed-in user's rows before
 * writing anything to Postgres.
 */
export function applyMutation(state: Snapshot, mutation: Mutation): Snapshot {
  switch (mutation.type) {
    case "trip.save": {
      const { trip } = mutation;
      const existing = state.trips.find((t) => t.id === trip.id);
      if (
        existing &&
        existing.homeCurrency !== trip.homeCurrency &&
        state.transactions.some((t) => t.tripId === trip.id)
      ) {
        throw new LedgerError("The home currency is fixed once a trip has transactions.");
      }
      return { ...state, trips: upsert(state.trips, trip) };
    }
    case "trip.delete":
      return {
        trips: state.trips.filter((t) => t.id !== mutation.id),
        transactions: state.transactions.filter((t) => t.tripId !== mutation.id),
        bookings: state.bookings.filter((b) => b.tripId !== mutation.id),
        dismissedPairs: state.dismissedPairs.filter((p) => p.tripId !== mutation.id),
      };
    case "transaction.save":
      return saveTransactions(state, [mutation.transaction]);
    case "transactions.import":
      return saveTransactions(state, mutation.transactions);
    case "transaction.delete": {
      const removed = new Set(
        state.transactions.filter((t) => t.id === mutation.id || t.refundOfId === mutation.id).map((t) => t.id),
      );
      return {
        ...state,
        transactions: state.transactions.filter((t) => !removed.has(t.id)),
        dismissedPairs: state.dismissedPairs.filter((p) => !removed.has(p.a) && !removed.has(p.b)),
      };
    }
    case "booking.save": {
      const { booking } = mutation;
      if (!state.trips.some((t) => t.id === booking.tripId)) throw new LedgerError("That trip no longer exists.");
      const previous = state.bookings.find((b) => b.id === booking.id);
      if (previous && previous.tripId !== booking.tripId) {
        throw new LedgerError("A booking cannot be moved to another trip.");
      }
      return { ...state, bookings: upsert(state.bookings, booking) };
    }
    case "booking.delete":
      return {
        ...state,
        bookings: state.bookings.filter((b) => b.id !== mutation.id),
        transactions: state.transactions.map((t) => (t.bookingId === mutation.id ? { ...t, bookingId: null } : t)),
      };
    case "duplicate.dismiss": {
      const { pair } = mutation;
      const owned = (id: string) => state.transactions.some((t) => t.id === id && t.tripId === pair.tripId);
      if (!owned(pair.a) || !owned(pair.b)) throw new LedgerError("Those transactions no longer exist.");
      if (state.dismissedPairs.some((p) => p.a === pair.a && p.b === pair.b)) return state;
      return { ...state, dismissedPairs: [...state.dismissedPairs, pair] };
    }
  }
}
