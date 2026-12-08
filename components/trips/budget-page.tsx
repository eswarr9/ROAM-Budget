"use client";

import { useState } from "react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLedger } from "@/hooks/use-ledger";
import { useTrip } from "@/hooks/use-trip";
import { CATEGORIES, CATEGORY_KEYS } from "@/lib/finance/categories";
import { formatMoney, parseAmount, toDecimal } from "@/lib/finance/money";
import type { Category, Trip } from "@/types";
import { TripDialog } from "./trip-dialog";

type Draft = Record<Category, string>;

const toDraft = (trip: Trip) =>
  Object.fromEntries(
    CATEGORY_KEYS.map((key) => [key, trip.categoryBudgets[key] ? toDecimal(trip.categoryBudgets[key], trip.homeCurrency) : ""]),
  ) as Draft;

function BudgetForm({ trip }: { trip: Trip }) {
  const { mutate } = useLedger();
  const { summary } = useTrip();
  const currency = trip.homeCurrency;
  const [draft, setDraft] = useState(() => toDraft(trip));
  const [saving, setSaving] = useState(false);

  const parsed = CATEGORY_KEYS.map((key) => {
    const text = draft[key].trim();
    const value = text === "" ? 0 : parseAmount(text, currency);
    return { key, value: value !== null && value >= 0 ? value : null };
  });
  const invalid = parsed.some((p) => p.value === null);
  const allocated = parsed.reduce((sum, p) => sum + (p.value ?? 0), 0);
  const left = trip.budgetMinor - allocated;
  const money = (minor: number) => formatMoney(minor, currency, { trim: true });

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (invalid) return;
    setSaving(true);
    const categoryBudgets = Object.fromEntries(parsed.filter((p) => p.value).map((p) => [p.key, p.value!]));
    await mutate({ type: "trip.save", trip: { ...trip, categoryBudgets } }, "Category budgets saved");
    setSaving(false);
  };

  return (
    <form onSubmit={save}>
      <div className="rounded-xl border bg-card">
        <div className="grid grid-cols-[minmax(0,1fr)_7.5rem] gap-4 border-b px-5 py-3 text-sm text-muted-foreground sm:grid-cols-[minmax(0,1fr)_7rem_7rem_9rem]">
          <span>Category</span>
          <span className="text-right max-sm:hidden">Spent</span>
          <span className="text-right max-sm:hidden">Left</span>
          <span className="text-right">Budget ({currency})</span>
        </div>
        <ul className="divide-y">
          {parsed.map(({ key, value }) => {
            const spent = summary.categories.find((c) => c.category === key)!.spent;
            const remaining = (value ?? 0) - spent;
            return (
              <li key={key} className="grid grid-cols-[minmax(0,1fr)_7.5rem] items-center gap-4 px-5 py-2.5 sm:grid-cols-[minmax(0,1fr)_7rem_7rem_9rem]">
                <label htmlFor={`budget-${key}`} className="font-medium">
                  {CATEGORIES[key]}
                  <span className="block text-sm font-normal text-muted-foreground sm:hidden">{money(spent)} spent</span>
                </label>
                <span className="text-right tabular-nums max-sm:hidden">{money(spent)}</span>
                <span className={`text-right tabular-nums max-sm:hidden ${remaining < 0 ? "text-destructive" : "text-muted-foreground"}`}>
                  {money(remaining)}
                </span>
                <Input
                  id={`budget-${key}`}
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="0"
                  className="text-right tabular-nums"
                  aria-invalid={value === null}
                  value={draft[key]}
                  onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
                />
              </li>
            );
          })}
        </ul>
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
        <p aria-live="polite" className={invalid || left < 0 ? "text-destructive" : ""}>
          {invalid
            ? "One of the amounts is not a valid number."
            : left < 0
              ? `Categories add up to ${money(-left)} more than the trip budget.`
              : left === 0
                ? `All of ${money(trip.budgetMinor)} is allocated.`
                : `${money(allocated)} allocated, ${money(left)} not assigned to a category.`}
        </p>
        <Button type="submit" disabled={invalid || saving}>
          Save category budgets
        </Button>
      </div>
    </form>
  );
}

export function BudgetPage() {
  const { trip } = useTrip();
  const [editing, setEditing] = useState(false);
  return (
    <>
      <PageHeader title="Budget" description={`${formatMoney(trip.budgetMinor, trip.homeCurrency, { trim: true })} for the whole trip, split by category.`}>
        <Button variant="outline" onClick={() => setEditing(true)}>
          Change total budget
        </Button>
      </PageHeader>
      <BudgetForm key={trip.id} trip={trip} />
      <TripDialog open={editing} trip={trip} onClose={() => setEditing(false)} />
    </>
  );
}
