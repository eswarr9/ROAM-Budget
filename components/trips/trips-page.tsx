"use client";

import { MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { BudgetMeter } from "@/components/dashboard/budget-meter";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useLedger } from "@/hooks/use-ledger";
import { summarizeTrip } from "@/lib/finance/calculations";
import { daysBetween, formatRange, todayIso } from "@/lib/finance/dates";
import { formatMoney } from "@/lib/finance/money";
import type { Trip } from "@/types";
import { TripDialog } from "./trip-dialog";

function tripState(trip: Trip, today: string): string {
  if (today > trip.endDate) return "Completed";
  if (today >= trip.startDate) return `Day ${daysBetween(trip.startDate, today) + 1} of ${daysBetween(trip.startDate, trip.endDate) + 1}`;
  const days = daysBetween(today, trip.startDate);
  return days === 1 ? "Leaves tomorrow" : `Leaves in ${days} days`;
}

export function TripsPage() {
  const { snapshot, mutate } = useLedger();
  const router = useRouter();
  const [editing, setEditing] = useState<Trip | "new" | null>(null);
  const [deleting, setDeleting] = useState<Trip | null>(null);
  const today = todayIso();
  const trips = [...snapshot.trips].sort((a, b) => b.startDate.localeCompare(a.startDate));

  return (
    <>
      <PageHeader title="Your trips">
        <Button onClick={() => setEditing("new")}>
          <Plus aria-hidden="true" /> New trip
        </Button>
      </PageHeader>

      {trips.length === 0 ? (
        <EmptyState title="No trips yet" description="Create a trip with dates and a budget, then add what you have already paid for." />
      ) : (
        <ul className="grid gap-5 md:grid-cols-2">
          {trips.map((trip) => {
            const summary = summarizeTrip(trip, snapshot.transactions);
            return (
              <li key={trip.id} className="relative rounded-xl border bg-card p-6 transition-colors focus-within:border-primary hover:border-primary">
                <p className="text-sm text-muted-foreground">{tripState(trip, today)}</p>
                <h2 className="mt-1 pr-12 text-2xl font-semibold">
                  <Link href={`/app/trips/${trip.id}`} className="outline-none after:absolute after:inset-0 after:rounded-xl">
                    {trip.name}
                  </Link>
                </h2>
                <p className="mt-1 text-muted-foreground">
                  {trip.destination}
                  <br />
                  {formatRange(trip.startDate, trip.endDate)}
                </p>
                <div className="mt-6">
                  <BudgetMeter summary={summary} currency={trip.homeCurrency} />
                </div>
                <dl className="mt-3 flex justify-between gap-4">
                  <div>
                    <dt className="text-sm text-muted-foreground">Spent</dt>
                    <dd className="font-semibold">{formatMoney(summary.spent, trip.homeCurrency, { trim: true })}</dd>
                  </div>
                  <div className="text-right">
                    <dt className="text-sm text-muted-foreground">Budget</dt>
                    <dd className="font-semibold">{formatMoney(summary.budget, trip.homeCurrency, { trim: true })}</dd>
                  </div>
                </dl>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="absolute top-4 right-4" aria-label={`Options for ${trip.name}`}>
                      <MoreHorizontal />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-40">
                    <DropdownMenuItem onSelect={() => setEditing(trip)}>
                      <Pencil aria-hidden="true" /> Edit trip
                    </DropdownMenuItem>
                    <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(trip)}>
                      <Trash2 aria-hidden="true" /> Delete trip
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </li>
            );
          })}
        </ul>
      )}

      <TripDialog
        open={editing !== null}
        trip={editing === "new" ? null : editing}
        onClose={(createdId) => {
          setEditing(null);
          if (createdId) router.push(`/app/trips/${createdId}`);
        }}
      />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={`Delete ${deleting?.name ?? "trip"}?`}
        description="Its expenses, refunds and bookings are deleted too. This cannot be undone."
        action="Delete trip"
        onConfirm={() => deleting && void mutate({ type: "trip.delete", id: deleting.id }, "Trip deleted")}
      />
    </>
  );
}
