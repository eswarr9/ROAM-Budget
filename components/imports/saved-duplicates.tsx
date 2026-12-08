"use client";

import { useMemo } from "react";
import { Button } from "@/components/ui/button";
import { useLedger } from "@/hooks/use-ledger";
import { useTrip } from "@/hooks/use-trip";
import { formatDate } from "@/lib/finance/dates";
import { formatMoney } from "@/lib/finance/money";
import { findSavedDuplicates } from "@/lib/imports/duplicates";

/** Duplicates already in the ledger, such as one payment typed by hand and imported later. */
export function SavedDuplicates() {
  const { snapshot, mutate } = useLedger();
  const { trip, transactions } = useTrip();
  const pairs = useMemo(
    () => findSavedDuplicates(trip, transactions, snapshot.dismissedPairs),
    [trip, transactions, snapshot.dismissedPairs],
  );
  if (pairs.length === 0) return null;

  return (
    <section className="rounded-xl border border-warning/50 bg-card p-5 sm:p-6" aria-labelledby="duplicates-title">
      <h2 id="duplicates-title" className="text-lg font-semibold">
        {pairs.length === 1 ? "One possible duplicate" : `${pairs.length} possible duplicates`} in your expenses
      </h2>
      <ul className="mt-4 divide-y">
        {pairs.map((pair) => (
          <li key={pair.first.id + pair.second.id} className="py-4 first:pt-0 last:pb-0">
            <p className="text-sm text-muted-foreground">{pair.reason}</p>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              {[pair.first, pair.second].map((tx) => {
                const linked = transactions.some((t) => t.refundOfId === tx.id);
                return (
                  <div key={tx.id} className="rounded-lg bg-muted p-3">
                    <p className="font-medium wrap-anywhere">{tx.merchant}</p>
                    <p className="text-sm text-muted-foreground">
                      {formatDate(tx.date)}, {formatMoney(tx.amountMinor, tx.currency)},{" "}
                      {tx.source === "manual" ? "typed in" : "imported"}
                    </p>
                    <Button
                      size="sm"
                      variant="outline"
                      className="mt-3"
                      disabled={linked}
                      title={linked ? "It has a refund linked to it" : undefined}
                      onClick={() => mutate({ type: "transaction.delete", id: tx.id }, "Duplicate removed")}
                    >
                      Remove this one
                    </Button>
                  </div>
                );
              })}
            </div>
            <Button
              size="sm"
              variant="ghost"
              className="mt-2"
              onClick={() => {
                const [a, b] = [pair.first.id, pair.second.id].sort();
                void mutate({ type: "duplicate.dismiss", pair: { tripId: trip.id, a, b } }, "Kept both");
              }}
            >
              Keep both
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
