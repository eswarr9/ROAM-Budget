import { Check } from "lucide-react";
import { CARD_CURRENCY, TIERS, type TierId } from "@/lib/card/rewards";
import { formatMoney } from "@/lib/finance/money";

/** The three card levels side by side. `current` highlights the level the cardholder is on. */
export function TierList({ current }: { current?: TierId }) {
  return (
    <ul className="grid gap-4 md:grid-cols-3">
      {TIERS.map((tier) => {
        const active = tier.id === current;
        return (
          <li
            key={tier.id}
            aria-current={active ? "true" : undefined}
            className={`rounded-xl border bg-card p-6 ${active ? "border-mark ring-1 ring-mark" : ""}`}
          >
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="text-xl font-semibold">{tier.name}</h3>
              {active && <span className="text-sm font-medium text-mark">Your level</span>}
            </div>
            <p className="mt-1 text-muted-foreground">
              {tier.minSpend === 0 ? "From day one" : `From ${formatMoney(tier.minSpend, CARD_CURRENCY, { trim: true })} card spend`}
            </p>
            <ul className="mt-5 space-y-2.5">
              {tier.perks.map((perk) => (
                <li key={perk} className="flex gap-2.5">
                  <Check className="mt-0.5 size-5 shrink-0 text-mark" aria-hidden="true" /> {perk}
                </li>
              ))}
            </ul>
          </li>
        );
      })}
    </ul>
  );
}
