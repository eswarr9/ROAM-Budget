"use client";

import { Lightbulb, Shuffle } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { bookingStats, countdown, pickTip, tipsFor } from "@/lib/bookings/insights";
import { formatDate, todayIso } from "@/lib/finance/dates";
import type { Booking, Trip } from "@/types";

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

function when(days: number): string {
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  return `In ${days} days`;
}

/** A countdown to the next booking, the trip in numbers, and a travel tip to shuffle. */
export function BookingHighlights({ trip, bookings }: { trip: Trip; bookings: Booking[] }) {
  // The page only renders in the browser, after the ledger loads, so today's date and Math.random are safe here.
  const today = todayIso();
  const next = countdown(trip, bookings, today);
  const stats = bookingStats(bookings);
  const tips = useMemo(() => tipsFor(bookings), [bookings]);
  const [tipIndex, setTipIndex] = useState(() => pickTip(tips, null, Math.random()));
  const tip = tips[tipIndex % tips.length];

  const numbers = [
    stats.nights > 0 && `${plural(stats.nights, "night")} booked`,
    stats.flights > 0 && plural(stats.flights, "flight"),
    stats.activities > 0 && (stats.activities === 1 ? "1 activity" : `${stats.activities} activities`),
  ].filter(Boolean);

  return (
    <div className="mb-6 grid gap-4 md:grid-cols-2">
      <section aria-label="Up next" className="rounded-xl bg-deep p-5 text-deep-foreground sm:p-6">
        {next.kind === "next" ? (
          <>
            <p className="text-deep-muted">Up next</p>
            <p data-testid="countdown" className="mt-1 text-3xl font-semibold tracking-tight">{when(next.days)}</p>
            <p className="mt-1">
              {next.booking.title}, {formatDate(next.booking.startDate)}
            </p>
          </>
        ) : next.kind === "ended" ? (
          <>
            <p className="text-deep-muted">All done</p>
            <p data-testid="countdown" className="mt-1 text-3xl font-semibold tracking-tight">
              {next.days === 0 ? "Ended today" : `Ended ${plural(next.days, "day")} ago`}
            </p>
            <p className="mt-1">Back home since {formatDate(trip.endDate)}. Time to plan the next one?</p>
          </>
        ) : (
          <>
            <p className="text-deep-muted">Up next</p>
            <p data-testid="countdown" className="mt-1 text-3xl font-semibold tracking-tight">Nothing else booked</p>
            <p className="mt-1">Everything on this trip so far has already started.</p>
          </>
        )}
        {numbers.length > 0 && <p className="mt-4 border-t border-white/15 pt-3 text-sm text-deep-muted">{numbers.join(" · ")}</p>}
      </section>

      <section aria-labelledby="tip-heading" className="flex flex-col rounded-xl border bg-card p-5 sm:p-6">
        <h2 id="tip-heading" className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
          <Lightbulb className="size-4 text-mark-alt" aria-hidden="true" /> Travel tip
        </h2>
        <p data-testid="travel-tip" aria-live="polite" className="mt-2 flex-1 text-lg">
          {tip.text}
        </p>
        <Button
          variant="outline"
          size="sm"
          className="mt-4 self-start"
          onClick={() => setTipIndex((current) => pickTip(tips, current % tips.length, Math.random()))}
        >
          <Shuffle aria-hidden="true" /> Another tip
        </Button>
      </section>
    </div>
  );
}
