"use client";

import { Check, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { CategoryBars } from "@/components/charts/category-bars";
import { DailyChart } from "@/components/charts/daily-chart";
import { JourneyChart } from "@/components/charts/journey-chart";
import { SplitBar } from "@/components/charts/split-bar";
import { EmptyState } from "@/components/empty-state";
import { useExpenseDialog } from "@/components/expenses/expense-dialog";
import { PageHeader, Panel } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { useLedger } from "@/hooks/use-ledger";
import { useTrip } from "@/hooks/use-trip";
import { signedHomeAmount } from "@/lib/finance/calculations";
import { CATEGORIES } from "@/lib/finance/categories";
import { formatDate, formatRange } from "@/lib/finance/dates";
import { formatMoney } from "@/lib/finance/money";
import { BudgetMeter } from "./budget-meter";

export function TripDashboard() {
  const { mutate } = useLedger();
  const { trip, transactions, summary } = useTrip();
  const { openExpense } = useExpenseDialog();
  const base = `/app/trips/${trip.id}`;
  const money = (minor: number) => formatMoney(minor, trip.homeCurrency, { trim: true });
  const pending = transactions.filter((t) => t.status === "pending");
  const over = summary.remaining < 0;

  const facts = [
    { label: "Spent before the trip", value: money(summary.phases.before) },
    { label: "Spent during the trip", value: money(summary.phases.during) },
    ...(summary.phases.after !== 0 ? [{ label: "Spent after the trip", value: money(summary.phases.after) }] : []),
    { label: "Pending payments", value: money(summary.pendingPayments) },
  ];

  return (
    <>
      <PageHeader title={trip.name} description={`${trip.destination}, ${formatRange(trip.startDate, trip.endDate)}`} />

      <section aria-label="Budget summary" className="rounded-xl bg-deep p-6 text-deep-foreground sm:p-8">
        <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
          <div>
            <p className="text-deep-muted">{over ? "Over budget by" : "Left to spend"}</p>
            <p data-testid="remaining" className="mt-1 text-5xl font-semibold tracking-tight sm:text-6xl">
              {money(Math.abs(summary.remaining))}
            </p>
          </div>
          <p className="text-lg">
            <span data-testid="spent" className="font-semibold">{money(summary.spent)}</span> spent of{" "}
            <span data-testid="budget">{money(summary.budget)}</span>
            <span className="text-deep-muted">
              {" "}(<span data-testid="percent">{summary.percentUsed}%</span>)
            </span>
          </p>
        </div>
        {/* The band is dark in both themes, so its meter uses the dark mark colours. */}
        <div className="dark mt-6">
          <BudgetMeter summary={summary} currency={trip.homeCurrency} className="h-3 bg-white/15" />
        </div>
        <dl className="mt-6 grid gap-x-8 gap-y-4 sm:auto-cols-fr sm:grid-flow-col">
          {facts.map((fact) => (
            <div key={fact.label} className="flex items-baseline justify-between gap-4 sm:block">
              <dt className="text-sm text-deep-muted">{fact.label}</dt>
              <dd className="text-xl font-semibold">{fact.value}</dd>
            </div>
          ))}
        </dl>
        {over && (
          <p className="mt-5 flex items-center gap-2">
            <TriangleAlert className="size-5 shrink-0" aria-hidden="true" /> Spending has passed the budget for this trip.
          </p>
        )}
      </section>

      {transactions.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            title="Start with what you have already paid"
            description="Visa fees, flights and deposits count from the day you pay them. Add one, or import a bank statement."
          >
            <Button onClick={() => openExpense()}>Add expense</Button>
            <Button asChild variant="outline">
              <Link href={`${base}/imports`}>Import a statement</Link>
            </Button>
          </EmptyState>
        </div>
      ) : (
        <div className="mt-6 grid gap-6 xl:grid-cols-2">
          <Panel title="From first payment to last" className="xl:col-span-2">
            <JourneyChart trip={trip} transactions={transactions} />
          </Panel>

          <Panel title="Budget by category" className="xl:row-span-2" aside={<Link className="underline underline-offset-4" href={`${base}/budget`}>Edit budgets</Link>}>
            <CategoryBars
              categories={summary.categories}
              currency={trip.homeCurrency}
              hrefFor={(category) => `${base}/expenses?category=${category}`}
            />
          </Panel>

          <Panel title="Each day of the trip" aside={`${formatMoney(summary.dailyAverage, trip.homeCurrency)} a day on average`}>
            <DailyChart trip={trip} transactions={transactions} days={summary.tripDays} average={summary.dailyAverage} />
          </Panel>

          <Panel title="How you paid">
            <SplitBar
              parts={[
                { label: "Card", value: summary.methods.card, display: formatMoney(summary.methods.card, trip.homeCurrency) },
                { label: "Cash", value: summary.methods.cash, display: formatMoney(summary.methods.cash, trip.homeCurrency) },
                ...(summary.methods.bank_transfer !== 0
                  ? [{ label: "Bank transfer", value: summary.methods.bank_transfer, display: formatMoney(summary.methods.bank_transfer, trip.homeCurrency) }]
                  : []),
              ]}
            />
            {summary.currencies.length > 1 && (
              <>
                <h3 className="mt-6 mb-2 border-t pt-5 font-sans font-semibold">Currencies</h3>
                <dl className="space-y-2">
                  {summary.currencies.map((c) => (
                    <div key={c.currency} className="flex flex-wrap items-baseline justify-between gap-x-4">
                      <dt>{formatMoney(c.original, c.currency)}</dt>
                      <dd className="tabular-nums">{formatMoney(c.home, trip.homeCurrency)}</dd>
                    </div>
                  ))}
                </dl>
              </>
            )}
          </Panel>

          {pending.length > 0 && (
            <Panel title="Waiting to settle" className="xl:self-start" aside="Not counted as spent yet">
              <ul className="divide-y">
                {pending.map((tx) => (
                  <li key={tx.id} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{tx.merchant}</p>
                      <p className="text-sm text-muted-foreground">
                        {tx.kind === "refund" ? "Refund due" : "Payment due"}, {formatMoney(tx.amountMinor, tx.currency)}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      aria-label={`Mark ${tx.merchant} as ${tx.kind === "refund" ? "received" : "paid"}`}
                      onClick={() =>
                        mutate(
                          { type: "transaction.save", transaction: { ...tx, status: "settled" } },
                          tx.kind === "refund" ? "Refund received" : "Payment settled",
                        )
                      }
                    >
                      <Check aria-hidden="true" /> {tx.kind === "refund" ? "Received" : "Paid"}
                    </Button>
                  </li>
                ))}
              </ul>
            </Panel>
          )}

          <Panel
            title="Latest expenses"
            className={pending.length > 0 ? "" : "xl:col-span-2"}
            aside={<Link className="underline underline-offset-4" href={`${base}/expenses`}>See all {transactions.length}</Link>}
          >
            <ul className="divide-y">
              {transactions.filter((t) => t.status === "settled").slice(0, 5).map((tx) => (
                <li key={tx.id} className="flex items-baseline justify-between gap-4 py-3 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{tx.merchant}</p>
                    <p className="text-sm text-muted-foreground">
                      {formatDate(tx.date)}, {CATEGORIES[tx.category]}
                    </p>
                  </div>
                  <p className="whitespace-nowrap tabular-nums">{formatMoney(signedHomeAmount(tx, trip), trip.homeCurrency)}</p>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      )}
    </>
  );
}
