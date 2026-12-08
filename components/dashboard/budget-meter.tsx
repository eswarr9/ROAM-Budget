import type { TripSummary } from "@/lib/finance/calculations";
import { formatMoney } from "@/lib/finance/money";
import type { CurrencyCode } from "@/types";

/** Spent and pending against the budget. When over budget the bar fills and turns to the alert colour. */
export function BudgetMeter({
  summary,
  currency,
  className = "h-2.5",
}: {
  summary: Pick<TripSummary, "budget" | "spent" | "pendingPayments" | "percentUsed">;
  currency: CurrencyCode;
  className?: string;
}) {
  const share = (value: number) => Math.min(100, Math.max(0, (value / summary.budget) * 100));
  const over = summary.spent > summary.budget;
  const spent = share(summary.spent);
  const pending = Math.min(100 - spent, share(summary.pendingPayments));
  const label = `${summary.percentUsed ?? 0}% of ${formatMoney(summary.budget, currency, { trim: true })} spent`;
  return (
    <div role="img" aria-label={label} className={`flex gap-0.5 overflow-hidden rounded-full bg-mark-track ${className}`}>
      <div className={over ? "bg-destructive" : "bg-mark"} style={{ width: `${spent}%` }} />
      {pending > 0 && <div className="bg-mark-alt" style={{ width: `${pending}%` }} />}
    </div>
  );
}
