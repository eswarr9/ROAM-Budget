import { Check } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { TierList } from "@/components/card/tier-list";
import { Button } from "@/components/ui/button";
import { supabaseConfig } from "@/lib/auth/config";

export const metadata: Metadata = { title: "Pricing", description: "ROAM Budget is free to use. There are no paid plans." };

const INCLUDED = [
  "Unlimited trips, expenses and bookings",
  "Category budgets and dashboards",
  "22 currencies with your own rates",
  "CSV import with duplicate checks",
  "Printable reports and CSV export",
];

export default function PricingPage() {
  const accounts = supabaseConfig() !== null;
  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-8 sm:py-20">
      <h1 className="text-4xl font-semibold tracking-tight sm:text-6xl">Free, with nothing to buy</h1>
      <p className="mt-5 max-w-2xl text-xl text-muted-foreground">
        ROAM Budget has no paid plans and takes no payments. If that ever changes, this page will say so first.
      </p>
      <div className="mt-12 grid gap-10 lg:grid-cols-[3fr_2fr]">
        <section className="rounded-xl bg-deep p-7 text-deep-foreground sm:p-10">
          <h2 className="text-2xl font-semibold">Everything in the app</h2>
          <p className="mt-2 text-5xl font-semibold">AED 0</p>
          <ul className="mt-8 space-y-3">
            {INCLUDED.map((item) => (
              <li key={item} className="flex gap-3">
                <Check className="mt-0.5 size-5 shrink-0 text-deep-muted" aria-hidden="true" /> {item}
              </li>
            ))}
          </ul>
          <Button asChild size="lg" className="mt-9 bg-deep-foreground text-[#134e4a] hover:bg-white">
            <Link href="/app">Open the demo</Link>
          </Button>
        </section>
        <div className="space-y-8 lg:py-4">
          <section>
            <h2 className="text-xl font-semibold">With an account</h2>
            <p className="mt-2 text-muted-foreground">
              {accounts
                ? "Sign up to store trips in the cloud and open them on any device. Accounts are free too."
                : "Cloud accounts are not switched on for this site, so trips are kept in your browser."}
            </p>
            {accounts && (
              <Button asChild variant="outline" className="mt-4">
                <Link href="/signup">Create an account</Link>
              </Button>
            )}
          </section>
          <section>
            <h2 className="text-xl font-semibold">Costs from other companies</h2>
            <p className="mt-2 text-muted-foreground">
              Running your own copy with Supabase, Google or Plaid may involve their fees. The demo uses none of them.
            </p>
          </section>
        </div>
      </div>

      <section aria-labelledby="card-levels" className="mt-20">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 id="card-levels" className="text-3xl font-semibold tracking-tight">ROAM Card levels</h2>
            <p className="mt-2 max-w-prose text-muted-foreground">
              Coming soon. The card has three levels. You move up by using it, not by paying for a plan.
            </p>
          </div>
          <Button asChild variant="outline">
            <Link href="/card">About the card</Link>
          </Button>
        </div>
        <div className="mt-8">
          <TierList />
        </div>
      </section>
    </div>
  );
}
