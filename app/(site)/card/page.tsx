import { ArrowRight, Gift, Percent, Plane } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { CardArt } from "@/components/card/card-art";
import { TierList } from "@/components/card/tier-list";
import { Button } from "@/components/ui/button";
import { CARD_ISSUER, CASHBACK_PERCENT, SAMPLE_OFFERS, TIERS, WELCOME_POINTS } from "@/lib/card/rewards";

export const metadata: Metadata = {
  title: "ROAM Card",
  description: `A travel credit card with ${CASHBACK_PERCENT}% cash back on flights and hotels. Coming soon.`,
};

const BENEFITS = [
  {
    Icon: Percent,
    title: `${CASHBACK_PERCENT}% cash back on flights and hotels`,
    text: "Book your flight and hotel through ROAM, pay with the card, and get money back on both.",
  },
  {
    Icon: Gift,
    title: `${WELCOME_POINTS.toLocaleString("en-GB")} welcome points`,
    text: "Added to your ROAM account as soon as your card application is approved.",
  },
  {
    Icon: Plane,
    title: "Travel offers that get better",
    text: "Vouchers and discounts on tours, transfers and stays. The more you use the card, the better the offers.",
  },
];

export default function CardPage() {
  const issuer = CARD_ISSUER ? `issued by ${CARD_ISSUER}` : "issued with a partner bank";
  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-8 sm:py-20">
      <section className="grid items-center gap-12 lg:grid-cols-[3fr_2fr]">
        <div>
          <p className="inline-flex rounded-full bg-accent px-3 py-1 text-sm font-medium text-accent-foreground">Coming soon</p>
          <h1 className="mt-5 text-4xl font-semibold tracking-tight sm:text-6xl">The ROAM Card</h1>
          <p className="mt-5 max-w-2xl text-xl text-muted-foreground">
            A travel credit card, {issuer}. Earn on every trip and see what the card gives back in the same place you track your budget.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-x-5 gap-y-3">
            <Button asChild size="lg">
              <Link href="/app/card">
                Try it in the demo <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
            <p className="text-muted-foreground">Applications are not open yet.</p>
          </div>
        </div>
        <CardArt className="mx-auto lg:mr-0 lg:rotate-[-4deg]" />
      </section>

      <section aria-labelledby="benefits" className="mt-20 sm:mt-28">
        <h2 id="benefits" className="text-3xl font-semibold tracking-tight">What you get</h2>
        <ul className="mt-8 grid gap-8 md:grid-cols-3">
          {BENEFITS.map(({ Icon, title, text }) => (
            <li key={title}>
              <Icon className="size-7 text-mark" aria-hidden="true" />
              <h3 className="mt-3 text-xl font-semibold">{title}</h3>
              <p className="mt-2 text-muted-foreground">{text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="levels" className="mt-20 sm:mt-28">
        <h2 id="levels" className="text-3xl font-semibold tracking-tight">Three levels</h2>
        <p className="mt-3 max-w-prose text-lg text-muted-foreground">
          Everyone starts on {TIERS[0].name}. Spend more on the card and you move up, with better offers at each level. There is no fee to move up.
        </p>
        <div className="mt-8">
          <TierList />
        </div>
      </section>

      <section aria-labelledby="offers" className="mt-20 sm:mt-28">
        <h2 id="offers" className="text-3xl font-semibold tracking-tight">Examples of offers</h2>
        <ul className="mt-8 grid gap-x-10 divide-y sm:grid-cols-2 sm:divide-y-0">
          {SAMPLE_OFFERS.map((offer) => (
            <li key={offer.title} className="flex items-baseline justify-between gap-4 border-b py-4">
              <span>
                <span className="block font-medium">{offer.title}</span>
                <span className="text-sm text-muted-foreground">{offer.detail}</span>
              </span>
              <span className="text-sm whitespace-nowrap text-muted-foreground">{TIERS.find((t) => t.id === offer.tier)!.name}</span>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm text-muted-foreground">Partner names are fictional examples.</p>
      </section>

      <section className="mt-20 rounded-xl border bg-card p-6 sm:p-8">
        <h2 className="text-xl font-semibold">Before you plan around it</h2>
        <p className="mt-2 max-w-prose text-muted-foreground">
          The ROAM Card is not available yet, and nothing on this page is an offer of credit. Cash back rates, levels, offers, fees and
          eligibility are examples until the card launches, when the issuing bank will publish the full terms.
        </p>
      </section>
    </div>
  );
}
