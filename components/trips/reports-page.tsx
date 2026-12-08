"use client";

import { Download, Printer } from "lucide-react";
import { useState } from "react";
import { FormField } from "@/components/form-field";
import { Logo } from "@/components/logo";
import { PageHeader, Panel } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useTrip } from "@/hooks/use-trip";
import { downloadFile } from "@/lib/download";
import { bookingPayment, signedHomeAmount } from "@/lib/finance/calculations";
import { CATEGORIES } from "@/lib/finance/categories";
import { formatDate, formatRange } from "@/lib/finance/dates";
import { fileSlug, transactionsToCsv } from "@/lib/finance/export";
import { formatMoney } from "@/lib/finance/money";

export function ReportsPage() {
  const { trip, transactions, bookings, summary } = useTrip();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const money = (minor: number) => formatMoney(minor, trip.homeCurrency);
  const inRange = transactions.filter((t) => (!from || t.date >= from) && (!to || t.date <= to));
  const ordered = [...transactions].reverse();
  const categories = summary.categories.filter((c) => c.budget > 0 || c.spent !== 0 || c.pending > 0);

  const figures: [string, string][] = [
    ["Budget", money(summary.budget)],
    ["Spent", money(summary.spent)],
    [summary.remaining < 0 ? "Over budget" : "Left", money(Math.abs(summary.remaining))],
    ["Before the trip", money(summary.phases.before)],
    ["During the trip", money(summary.phases.during)],
    ...(summary.phases.after !== 0 ? ([["After the trip", money(summary.phases.after)]] as [string, string][]) : []),
    ["Refunds received", money(summary.refunded)],
    ["Payments pending", money(summary.pendingPayments)],
    ["Refunds pending", money(summary.pendingRefunds)],
  ];

  return (
    <>
      <div className="print:hidden">
        <PageHeader title="Reports" description="Print the summary below, save it as a PDF, or export the transactions.">
          <Button onClick={() => window.print()}>
            <Printer aria-hidden="true" /> Print or save as PDF
          </Button>
        </PageHeader>
        <Panel title="Export transactions" className="mb-6">
          <div className="grid gap-4 sm:grid-cols-[10rem_10rem_auto] sm:items-end">
            <FormField label="From (optional)">{(c) => <Input {...c} type="date" value={from} onChange={(e) => setFrom(e.target.value)} />}</FormField>
            <FormField label="To (optional)">{(c) => <Input {...c} type="date" value={to} onChange={(e) => setTo(e.target.value)} />}</FormField>
            <Button
              variant="outline"
              className="sm:justify-self-start"
              disabled={inRange.length === 0}
              onClick={() => downloadFile(`${fileSlug(trip.name)}-expenses.csv`, transactionsToCsv(trip, inRange, transactions), "text/csv")}
            >
              <Download aria-hidden="true" /> Export {inRange.length} as CSV
            </Button>
          </div>
        </Panel>
      </div>

      <article className="rounded-xl border bg-card p-5 sm:p-8 print:border-0 print:p-0" aria-label="Trip summary">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b pb-6">
          <div>
            <h2 className="text-3xl font-semibold">{trip.name}</h2>
            <p className="mt-1 text-muted-foreground">
              {trip.destination}, {formatRange(trip.startDate, trip.endDate)}
            </p>
          </div>
          <div className="hidden print:block">
            <Logo />
          </div>
        </header>

        <dl className="grid grid-cols-2 gap-x-6 gap-y-5 py-6 sm:grid-cols-3 print:grid-cols-3">
          {figures.map(([label, value]) => (
            <div key={label}>
              <dt className="text-sm text-muted-foreground">{label}</dt>
              <dd className="text-lg font-semibold">{value}</dd>
            </div>
          ))}
        </dl>

        <h3 className="mt-4 mb-2 text-lg font-semibold">By category</h3>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Category</TableHead>
              <TableHead className="text-right">Budget</TableHead>
              <TableHead className="text-right">Spent</TableHead>
              <TableHead className="text-right">Left</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="tabular-nums">
            {categories.map((c) => (
              <TableRow key={c.category}>
                <TableCell>{CATEGORIES[c.category]}</TableCell>
                <TableCell className="text-right">{money(c.budget)}</TableCell>
                <TableCell className="text-right">{money(c.spent)}</TableCell>
                <TableCell className="text-right">{money(c.remaining)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
          <TableFooter className="tabular-nums">
            <TableRow>
              <TableCell>Total</TableCell>
              <TableCell className="text-right">{money(summary.allocated)}</TableCell>
              <TableCell className="text-right">{money(summary.spent)}</TableCell>
              <TableCell className="text-right">{money(summary.allocated - summary.spent)}</TableCell>
            </TableRow>
          </TableFooter>
        </Table>

        {bookings.length > 0 && (
          <>
            <h3 className="mt-8 mb-2 text-lg font-semibold">Bookings</h3>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Booking</TableHead>
                  <TableHead>Dates</TableHead>
                  <TableHead>Reference</TableHead>
                  <TableHead className="text-right">Price</TableHead>
                  <TableHead className="text-right">Still owed</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="tabular-nums">
                {bookings.map((b) => (
                  <TableRow key={b.id}>
                    <TableCell className="whitespace-normal">
                      {b.title}
                      {b.status !== "confirmed" && ` (${b.status})`}
                    </TableCell>
                    <TableCell>{b.endDate ? formatRange(b.startDate, b.endDate) : formatDate(b.startDate)}</TableCell>
                    <TableCell>{b.reference || "None"}</TableCell>
                    <TableCell className="text-right">{formatMoney(b.amountMinor, b.currency)}</TableCell>
                    <TableCell className="text-right">{formatMoney(bookingPayment(b, transactions).outstanding, b.currency)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </>
        )}

        <h3 className="mt-8 mb-2 text-lg font-semibold">Transactions</h3>
        {ordered.length === 0 ? (
          <p className="text-muted-foreground">No transactions yet.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Paid to</TableHead>
                <TableHead>Category</TableHead>
                <TableHead className="text-right">Original</TableHead>
                <TableHead className="text-right">{trip.homeCurrency}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="tabular-nums">
              {ordered.map((t) => (
                <TableRow key={t.id}>
                  <TableCell>{formatDate(t.date)}</TableCell>
                  <TableCell className="min-w-40 whitespace-normal">
                    {t.merchant}
                    {t.kind === "refund" && " (refund)"}
                    {t.status === "pending" && " (pending, not in totals)"}
                  </TableCell>
                  <TableCell>{CATEGORIES[t.category]}</TableCell>
                  <TableCell className="text-right">{formatMoney(t.amountMinor, t.currency)}</TableCell>
                  <TableCell className="text-right">{money(signedHomeAmount(t, trip))}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </article>
    </>
  );
}
