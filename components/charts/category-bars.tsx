import Link from "next/link";
import type { CategorySummary } from "@/lib/finance/calculations";
import { CATEGORIES } from "@/lib/finance/categories";
import { formatMoney } from "@/lib/finance/money";
import type { CurrencyCode } from "@/types";

/** Each category's spending against its own budget. Every row states its figures, so colour is never the only cue. */
export function CategoryBars({
  categories,
  currency,
  hrefFor,
}: {
  categories: CategorySummary[];
  currency: CurrencyCode;
  hrefFor?: (category: CategorySummary["category"]) => string;
}) {
  const rows = categories.filter((c) => c.budget > 0 || c.spent !== 0).sort((a, b) => b.spent - a.spent);
  if (rows.length === 0) return <p className="text-muted-foreground">Nothing budgeted or spent yet.</p>;
  return (
    <ul className="space-y-4">
      {rows.map((c) => {
        const over = c.budget > 0 && c.spent > c.budget;
        const width = c.budget > 0 ? Math.min(100, Math.max(0, (c.spent / c.budget) * 100)) : 100;
        const name = CATEGORIES[c.category];
        return (
          <li key={c.category} className="break-inside-avoid">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4">
              {hrefFor ? (
                <Link href={hrefFor(c.category)} className="font-medium underline-offset-4 hover:underline">
                  {name}
                </Link>
              ) : (
                <span className="font-medium">{name}</span>
              )}
              <span className="text-sm tabular-nums">
                {formatMoney(c.spent, currency, { trim: true })}
                <span className="text-muted-foreground">
                  {c.budget > 0 ? ` of ${formatMoney(c.budget, currency, { trim: true })}` : ", no budget set"}
                </span>
              </span>
            </div>
            <div className={`mt-1.5 h-2 overflow-hidden rounded-full ${c.budget > 0 ? "bg-mark-track" : "bg-muted"}`} aria-hidden="true">
              {c.budget > 0 && <div className={`h-full rounded-full ${over ? "bg-destructive" : "bg-mark"}`} style={{ width: `${width}%` }} />}
            </div>
            {over && (
              <p className="mt-1 text-sm text-destructive">
                {formatMoney(c.spent - c.budget, currency, { trim: true })} over budget
              </p>
            )}
          </li>
        );
      })}
    </ul>
  );
}
