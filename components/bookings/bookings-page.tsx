"use client";

import { BedDouble, MoreHorizontal, Pencil, Plane, Plus, Ticket, TrainFront, Trash2, Wallet } from "lucide-react";
import { useState } from "react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { EmptyState } from "@/components/empty-state";
import { useExpenseDialog } from "@/components/expenses/expense-dialog";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useLedger } from "@/hooks/use-ledger";
import { useTrip } from "@/hooks/use-trip";
import { bookingPayment } from "@/lib/finance/calculations";
import { formatDate, formatRange } from "@/lib/finance/dates";
import { formatMoney } from "@/lib/finance/money";
import type { Booking, BookingType, Category } from "@/types";
import { BookingHighlights } from "./booking-highlights";
import { BOOKING_TYPES, BookingDialog } from "./booking-dialog";

const ICONS: Record<BookingType, typeof Plane> = {
  flight: Plane, stay: BedDouble, activity: Ticket, transport: TrainFront, other: Ticket,
};
const CATEGORY: Record<BookingType, Category> = {
  flight: "flights", stay: "accommodation", activity: "activities", transport: "transport", other: "other",
};

export function BookingsPage() {
  const { mutate } = useLedger();
  const { trip, bookings, transactions } = useTrip();
  const { openExpense } = useExpenseDialog();
  const [editing, setEditing] = useState<Booking | "new" | null>(null);
  const [deleting, setDeleting] = useState<Booking | null>(null);

  return (
    <>
      <PageHeader title="Bookings" description="Flights, stays and plans, with what is paid and what is still owed.">
        <Button onClick={() => setEditing("new")}>
          <Plus aria-hidden="true" /> Add booking
        </Button>
      </PageHeader>

      {bookings.length > 0 && <BookingHighlights trip={trip} bookings={bookings} />}

      {bookings.length === 0 ? (
        <EmptyState title="No bookings yet" description="Add a flight or a stay to keep its reference, dates and payments together." />
      ) : (
        <ol className="space-y-4">
          {bookings.map((booking) => {
            const Icon = ICONS[booking.type];
            const payment = bookingPayment(booking, transactions);
            const cancelled = booking.status === "cancelled";
            const money = (minor: number) => formatMoney(minor, booking.currency, { trim: true });
            return (
              <li key={booking.id} className="rounded-xl border bg-card p-5">
                <div className="flex items-start gap-4">
                  <Icon className="mt-1 size-5 shrink-0 text-primary" role="img" aria-label={BOOKING_TYPES[booking.type]} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className={`text-lg font-semibold wrap-anywhere ${cancelled ? "line-through" : ""}`}>{booking.title}</h2>
                      {booking.status === "pending" && <Badge variant="outline" className="border-warning text-warning">Awaiting confirmation</Badge>}
                      {cancelled && <Badge variant="secondary">Cancelled</Badge>}
                    </div>
                    <p className="text-muted-foreground">
                      {booking.endDate ? formatRange(booking.startDate, booking.endDate) : formatDate(booking.startDate)}
                    </p>
                    <dl className="mt-3 flex flex-wrap gap-x-8 gap-y-2 text-sm">
                      {[
                        ["Booked with", booking.provider],
                        ["Reference", booking.reference],
                        ["Price", money(booking.amountMinor)],
                        ["Paid", money(payment.paid)],
                        ...(payment.pending > 0 ? [["Pending", money(payment.pending)]] : []),
                        ...(payment.outstanding > 0 ? [["Still owed", money(payment.outstanding)]] : []),
                      ].map(([label, value]) =>
                        value ? (
                          <div key={label}>
                            <dt className="text-muted-foreground">{label}</dt>
                            <dd className="font-medium wrap-anywhere">{value}</dd>
                          </div>
                        ) : null,
                      )}
                    </dl>
                    {booking.notes && <p className="mt-3 text-sm whitespace-pre-line wrap-anywhere">{booking.notes}</p>}
                    {payment.outstanding > 0 && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="mt-4"
                        onClick={() =>
                          openExpense({
                            merchant: booking.title, category: CATEGORY[booking.type], currency: booking.currency,
                            amountMinor: payment.outstanding, bookingId: booking.id,
                          })
                        }
                      >
                        <Wallet aria-hidden="true" /> Record payment
                      </Button>
                    )}
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" aria-label={`Options for ${booking.title}`}>
                        <MoreHorizontal />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-40">
                      <DropdownMenuItem onSelect={() => setEditing(booking)}>
                        <Pencil aria-hidden="true" /> Edit
                      </DropdownMenuItem>
                      <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(booking)}>
                        <Trash2 aria-hidden="true" /> Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </li>
            );
          })}
        </ol>
      )}

      <BookingDialog open={editing !== null} booking={editing === "new" ? null : editing} onClose={() => setEditing(null)} />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={`Delete ${deleting?.title ?? "booking"}?`}
        description="Payments recorded for it stay in your expenses. This cannot be undone."
        action="Delete booking"
        onConfirm={() => deleting && void mutate({ type: "booking.delete", id: deleting.id }, "Booking deleted")}
      />
    </>
  );
}
