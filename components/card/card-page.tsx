"use client";

import { Check, CreditCard, Lock } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { CardArt } from "@/components/card/card-art";
import { TierList } from "@/components/card/tier-list";
import { PageHeader, Panel } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { useLedger } from "@/hooks/use-ledger";
import { useRoamCard } from "@/hooks/use-roam-card";
import {
  CARD_CURRENCY, CASHBACK_PERCENT, SAMPLE_OFFERS, summarizeCard, tierRank, TIERS, WELCOME_POINTS,
} from "@/lib/card/rewards";
import { formatMoney } from "@/lib/finance/money";

const money = (minor: number) => formatMoney(minor, CARD_CURRENCY);
const points = (n: number) => n.toLocaleString("en-GB");

export function CardPage() {
  const { snapshot } = useLedger();
  const card = useRoamCard();

  if (card.added === null) return <PageHeader title="ROAM Card" />;

  if (!card.added) {
    return (
      <>
        <PageHeader title="ROAM Card" description="See your points, cash back and travel offers in one place." />
        <Panel className="grid items-center gap-8 md:grid-cols-[2fr_3fr] md:gap-12">
          <CardArt className="mx-auto" />
          <div>
            <h2 className="text-2xl font-semibold">Add your ROAM Card</h2>
            <ul className="mt-4 space-y-2.5">
              {[
                `${points(WELCOME_POINTS)} welcome points`,
                `${CASHBACK_PERCENT}% cash back on flights and hotels`,
                "Travel offers that get better as you use the card",
              ].map((line) => (
                <li key={line} className="flex gap-2.5">
                  <Check className="mt-0.5 size-5 shrink-0 text-mark" aria-hidden="true" /> {line}
                </li>
              ))}
            </ul>
            <Button
              size="lg"
              className="mt-7"
              onClick={() => {
                if (card.add()) toast.success(`Card added. ${points(WELCOME_POINTS)} welcome points are yours.`);
                else toast.error("This browser would not save the card. Check that site storage is allowed.");
              }}
            >
              <CreditCard aria-hidden="true" /> Add card
            </Button>
            <p className="mt-4 text-sm text-muted-foreground">
              This is a preview. The card is not available yet, so this adds a sample card to this browser only. No application is made and
              no card details are asked for. <Link href="/card" className="underline underline-offset-4">About the card</Link>
            </p>
          </div>
        </Panel>
      </>
    );
  }

  const summary = summarizeCard(snapshot);
  const rank = tierRank(summary.tier.id);
  const stats = [
    { label: "Points", value: points(summary.points), id: "card-points" },
    { label: "Cash back earned", value: money(summary.cashback), id: "card-cashback" },
    { label: "Card spend", value: money(summary.spend), id: "card-spend" },
  ];

  return (
    <>
      <PageHeader title="ROAM Card" description="A preview of what the card earns from the card payments in your trips.">
        <Button
          variant="outline"
          onClick={() => {
            if (card.remove()) toast.success("Card removed from this browser.");
          }}
        >
          Remove card
        </Button>
      </PageHeader>

      <section aria-label="Card summary" className="grid gap-6 rounded-xl bg-deep p-6 text-deep-foreground sm:p-8 lg:grid-cols-[auto_1fr] lg:gap-12">
        <CardArt tierName={summary.tier.name} className="mx-auto w-80 max-w-full" />
        <div className="flex flex-col justify-center">
          <p className="text-deep-muted">Your level</p>
          <p data-testid="card-tier" className="mt-1 text-4xl font-semibold tracking-tight">{summary.tier.name}</p>
          <dl className="mt-6 grid gap-x-8 gap-y-4 sm:grid-cols-3">
            {stats.map((stat) => (
              <div key={stat.label} className="flex items-baseline justify-between gap-4 sm:block">
                <dt className="text-sm text-deep-muted">{stat.label}</dt>
                <dd data-testid={stat.id} className="text-xl font-semibold">{stat.value}</dd>
              </div>
            ))}
          </dl>
          {summary.next ? (
            <div className="mt-6">
              <p>
                {money(summary.next.remaining)} more card spend to reach <strong>{summary.next.tier.name}</strong>.
              </p>
              <div
                role="img"
                aria-label={`${summary.next.percent}% of the way to ${summary.next.tier.name}`}
                className="mt-3 h-3 overflow-hidden rounded-full bg-white/15"
              >
                <div className="h-full rounded-full bg-[#f5b65b]" style={{ width: `${summary.next.percent}%` }} />
              </div>
            </div>
          ) : (
            <p className="mt-6">You are on the highest level.</p>
          )}
        </div>
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-[3fr_2fr]">
        <Panel title="Your offers" aside="Sample offers">
          <ul className="divide-y">
            {SAMPLE_OFFERS.map((offer) => {
              const unlocked = tierRank(offer.tier) <= rank;
              const tierName = TIERS.find((t) => t.id === offer.tier)!.name;
              return (
                <li key={offer.title} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <p className={`font-medium ${unlocked ? "" : "text-muted-foreground"}`}>{offer.title}</p>
                    <p className="text-sm text-muted-foreground">{offer.detail}</p>
                  </div>
                  {unlocked ? (
                    <span className="flex items-center gap-1.5 text-sm font-medium whitespace-nowrap text-mark">
                      <Check className="size-4" aria-hidden="true" /> Unlocked
                    </span>
                  ) : (
                    <span className="flex items-center gap-1.5 text-sm whitespace-nowrap text-muted-foreground">
                      <Lock className="size-4" aria-hidden="true" /> {tierName}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </Panel>

        <Panel title="How this is worked out">
          <ul className="list-disc space-y-2 pl-5 text-muted-foreground">
            <li>Card spend counts settled card payments, less card refunds, in trips kept in {CARD_CURRENCY}.</li>
            <li>
              Cash back is {CASHBACK_PERCENT}% of card spend on flights and hotels ({money(summary.cashbackBase)} so far). Once the card launches,
              only bookings made through ROAM will earn it.
            </li>
            <li>{points(WELCOME_POINTS)} welcome points come with the card.</li>
            {summary.skippedTrips > 0 && (
              <li>
                {summary.skippedTrips === 1 ? "One trip is" : `${summary.skippedTrips} trips are`} kept in another currency, so{" "}
                {summary.skippedTrips === 1 ? "it is" : "they are"} not counted.
              </li>
            )}
            <li>All figures are examples until the card&apos;s terms are published.</li>
          </ul>
        </Panel>
      </div>

      <section aria-labelledby="levels" className="mt-10">
        <h2 id="levels" className="mb-4 text-2xl font-semibold tracking-tight">Card levels</h2>
        <TierList current={summary.tier.id} />
      </section>
    </>
  );
}
