import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { CardArt } from "@/components/card/card-art";
import { CategoryBars } from "@/components/charts/category-bars";
import { RouteLedger } from "@/components/marketing/route-ledger";
import { Button } from "@/components/ui/button";
import { createDemoSnapshot, THAILAND_ID } from "@/fixtures/demo";
import { SAMPLE_BANK_TRANSACTIONS } from "@/fixtures/sample-bank";
import { homeAmount, summarizeTrip } from "@/lib/finance/calculations";
import { CASHBACK_PERCENT, WELCOME_POINTS } from "@/lib/card/rewards";
import { formatDate } from "@/lib/finance/dates";
import { formatMoney } from "@/lib/finance/money";
import { bankToBatch } from "@/lib/imports/bank";
import { reviewCandidates } from "@/lib/imports/duplicates";

function Feature({ title, text, children, flip = false }: { title: string; text: string; children: React.ReactNode; flip?: boolean }) {
  return (
    <section className="grid items-center gap-8 lg:grid-cols-2 lg:gap-20">
      <div className={flip ? "lg:order-2" : ""}>
        <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h2>
        <p className="mt-4 max-w-prose text-lg text-muted-foreground">{text}</p>
      </div>
      <div className="rounded-xl border bg-card p-5 sm:p-7">{children}</div>
    </section>
  );
}

export default function HomePage() {
  // The panels below run the same code as the app on the same sample trip.
  const snapshot = createDemoSnapshot();
  const trip = snapshot.trips.find((t) => t.id === THAILAND_ID)!;
  const summary = summarizeTrip(trip, snapshot.transactions);
  const topCategories = [...summary.categories].sort((a, b) => b.spent - a.spent).slice(0, 5);
  const review = reviewCandidates(
    bankToBatch(SAMPLE_BANK_TRANSACTIONS, "bank_sample").candidates, snapshot.transactions, trip, () => "0.11",
  );
  const duplicate = review.find((r) => r.existing)!;
  const foreign = ["Yaowarat street food", "Rim Nam Kitchen", "Phi Phi ferry", "Lotus Garden massage"].map(
    (name) => snapshot.transactions.find((t) => t.merchant === name)!,
  );

  return (
    <>
      <div className="mx-auto max-w-7xl px-4 pt-12 pb-14 sm:px-8 sm:pt-20 sm:pb-20">
        <h1 className="max-w-4xl text-5xl leading-[1.02] font-semibold tracking-tight sm:text-7xl">Every Expense. One Place.</h1>
        <p className="mt-6 max-w-2xl text-xl text-muted-foreground">
          From your first visa payment to your last taxi ride. ROAM Budget keeps the whole trip in one ledger, in your own currency.
        </p>
        <div className="mt-9 flex flex-wrap items-center gap-x-5 gap-y-3">
          <Button asChild size="lg">
            <Link href="/app">
              Open the demo <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
          <p className="text-muted-foreground">No account needed. Data stays in your browser.</p>
        </div>
      </div>

      <RouteLedger />

      <div id="features" className="mx-auto max-w-7xl space-y-20 px-4 py-20 sm:px-8 sm:space-y-28 sm:py-28">
        <Feature
          title="Know where the budget went"
          text="Set a total, then split it by category. Spending before departure counts from the day you pay, so the number you see at the airport is the real one."
        >
          <CategoryBars categories={topCategories} currency={trip.homeCurrency} />
        </Feature>

        <Feature
          flip
          title="Pay in baht, think in dirhams"
          text="Record each expense in the currency you paid, cash or card. Every entry keeps its own rate, so yesterday's exchange never changes last week's total."
        >
          <ul className="divide-y">
            {foreign.map((tx) => (
              <li key={tx.id} className="flex items-baseline justify-between gap-4 py-3 first:pt-0 last:pb-0">
                <span>
                  <span className="block font-medium">{tx.merchant}</span>
                  <span className="text-sm text-muted-foreground">{tx.paymentMethod === "cash" ? "Cash" : "Card"}, {formatDate(tx.date, false)}</span>
                </span>
                <span className="text-right tabular-nums">
                  <span className="block">{formatMoney(tx.amountMinor, tx.currency)}</span>
                  <span className="text-sm text-muted-foreground">{formatMoney(homeAmount(tx, trip), trip.homeCurrency)}</span>
                </span>
              </li>
            ))}
          </ul>
        </Feature>

        <Feature
          title="Import a statement without counting twice"
          text="Load a CSV from your bank. Rows that match something you already typed in are flagged, and you choose whether to skip, keep both or update the saved one."
        >
          <p className="font-semibold text-warning">Likely duplicate</p>
          <p className="text-sm text-muted-foreground">{duplicate.match!.reason}</p>
          <dl className="mt-5 grid gap-3 sm:grid-cols-2">
            {[
              { label: "On the statement", name: duplicate.candidate.merchant, date: duplicate.candidate.date },
              { label: "Already in your trip", name: duplicate.existing!.merchant, date: duplicate.existing!.date },
            ].map((side) => (
              <div key={side.label} className="rounded-lg bg-muted p-4">
                <dt className="text-sm text-muted-foreground">{side.label}</dt>
                <dd className="mt-1">
                  <span className="block font-medium wrap-anywhere">{side.name}</span>
                  {formatDate(side.date, false)}, {formatMoney(duplicate.candidate.amountMinor, duplicate.candidate.currency)}
                </dd>
              </div>
            ))}
          </dl>
        </Feature>
      </div>

      <section aria-labelledby="card" className="bg-deep text-deep-foreground">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-20 sm:px-8 lg:grid-cols-2 lg:gap-20">
          <div>
            <p className="text-deep-muted">Coming soon</p>
            <h2 id="card" className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">The ROAM Card</h2>
            <p className="mt-4 max-w-prose text-lg text-deep-muted">
              {CASHBACK_PERCENT}% cash back on flights and hotels booked through ROAM, {WELCOME_POINTS.toLocaleString("en-GB")} welcome
              points, and travel offers that get better the more you use it.
            </p>
            <Button asChild size="lg" className="mt-8 bg-deep-foreground text-[#134e4a] hover:bg-white">
              <Link href="/card">
                See the card <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
          </div>
          <CardArt className="mx-auto lg:mr-0" />
        </div>
      </section>

      <section className="border-t bg-card">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-20 sm:px-8 lg:grid-cols-[1fr_2fr] lg:gap-20">
          <h2 className="text-3xl font-semibold tracking-tight">What works today, and what needs setting up</h2>
          <dl className="divide-y">
            {[
              ["Works in the demo", "Trips, expenses, refunds, pending payments, budgets, currencies, bookings, CSV import, duplicate checks, reports and exports."],
              ["Shown with sample data", "Gmail receipts and bank feeds. The demo uses fictional emails and transactions, labelled as samples."],
              ["Needs setting up", "Accounts with cloud storage, Google sign-in, live Gmail and live bank connections. Whoever runs this site adds the keys for each."],
              ["Preview only", "The ROAM Card. It is not available yet, so the demo shows what it would earn from your card spending."],
              ["Not included", "Live exchange rates. Suggested rates are fixed approximations for you to correct."],
            ].map(([term, text]) => (
              <div key={term} className="grid gap-1 py-5 first:pt-0 last:pb-0 sm:grid-cols-[12rem_1fr] sm:gap-6">
                <dt className="font-semibold">{term}</dt>
                <dd className="text-muted-foreground">{text}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
    </>
  );
}
