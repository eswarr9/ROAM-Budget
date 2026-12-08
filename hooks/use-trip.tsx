"use client";

import Link from "next/link";
import { createContext, useContext, useMemo } from "react";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { summarizeTrip, type TripSummary } from "@/lib/finance/calculations";
import type { Booking, Transaction, Trip } from "@/types";
import { useLedger } from "./use-ledger";

interface TripContextValue {
  trip: Trip;
  /** This trip's transactions, newest first. */
  transactions: Transaction[];
  bookings: Booking[];
  summary: TripSummary;
}

const TripContext = createContext<TripContextValue | null>(null);

export function TripProvider({ tripId, children }: { tripId: string; children: React.ReactNode }) {
  const { snapshot } = useLedger();
  const value = useMemo<TripContextValue | null>(() => {
    const trip = snapshot.trips.find((t) => t.id === tripId);
    if (!trip) return null;
    const transactions = snapshot.transactions
      .filter((t) => t.tripId === tripId)
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
    const bookings = snapshot.bookings
      .filter((b) => b.tripId === tripId)
      .sort((a, b) => a.startDate.localeCompare(b.startDate));
    return { trip, transactions, bookings, summary: summarizeTrip(trip, transactions) };
  }, [snapshot, tripId]);

  if (!value) {
    return (
      <EmptyState title="This trip was not found" description="It may have been deleted, or it belongs to another account or browser.">
        <Button asChild>
          <Link href="/app">See all trips</Link>
        </Button>
      </EmptyState>
    );
  }
  return <TripContext.Provider value={value}>{children}</TripContext.Provider>;
}

export function useTrip(): TripContextValue {
  const value = useContext(TripContext);
  if (!value) throw new Error("useTrip must be used inside TripProvider");
  return value;
}
