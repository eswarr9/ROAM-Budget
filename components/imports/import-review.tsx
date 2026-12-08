"use client";

import { useMemo, useState } from "react";
import { FormField } from "@/components/form-field";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useLedger } from "@/hooks/use-ledger";
import { useTrip } from "@/hooks/use-trip";
import { CATEGORIES, CATEGORY_KEYS } from "@/lib/finance/categories";
import { indicativeRate } from "@/lib/finance/currency";
import { formatDate } from "@/lib/finance/dates";
import { convertMinor, formatMoney, isValidRate } from "@/lib/finance/money";
import type { ImportBatch } from "@/lib/imports/candidate";
import { resolveReview, reviewCandidates, type MatchLevel, type Resolution } from "@/lib/imports/duplicates";
import type { Category, CurrencyCode } from "@/types";

const PAGE = 100;
const LEVELS: Record<MatchLevel, string> = { exact: "Duplicate", likely: "Likely duplicate", possible: "Possible duplicate" };

export function ImportReview({ batch, onDone }: { batch: ImportBatch; onDone: () => void }) {
  const { mutate } = useLedger();
  const { trip, transactions } = useTrip();
  const [rates, setRates] = useState<Partial<Record<CurrencyCode, string>>>({});
  const [categories, setCategories] = useState<Record<string, Category>>({});
  const [choices, setChoices] = useState<Record<string, Resolution>>({});
  const [shown, setShown] = useState(PAGE);
  const [saving, setSaving] = useState(false);

  const foreign = useMemo(
    () => [...new Set(batch.candidates.map((c) => c.currency))].filter((c) => c !== trip.homeCurrency),
    [batch, trip.homeCurrency],
  );
  const suggested = useMemo(() => {
    const result: Partial<Record<CurrencyCode, string>> = {};
    for (const c of foreign) {
      result[c] = transactions.find((t) => t.currency === c)?.fxRate ?? indicativeRate(c, trip.homeCurrency);
    }
    return result;
  }, [foreign, transactions, trip.homeCurrency]);
  const badRate = foreign.some((c) => !isValidRate(rates[c] ?? suggested[c]!));

  const rows = useMemo(() => {
    const rateFor = (c: CurrencyCode) => {
      const typed = rates[c];
      return typed && isValidRate(typed) ? typed : (suggested[c] ?? "1");
    };
    const candidates = batch.candidates.map((c) => ({ ...c, category: categories[c.key] ?? c.category }));
    return reviewCandidates(candidates, transactions, trip, rateFor).map((row) => ({
      ...row,
      resolution: choices[row.candidate.key] ?? row.suggested,
      home: convertMinor(row.candidate.amountMinor, row.candidate.currency, trip.homeCurrency, rateFor(row.candidate.currency)),
    }));
  }, [batch, categories, choices, rates, suggested, transactions, trip]);

  const counts = { import: 0, replace: 0, skip: 0 };
  for (const row of rows) counts[row.resolution]++;
  const saves = counts.import + counts.replace;

  const save = async () => {
    setSaving(true);
    const resolved = resolveReview(
      rows, trip, (c) => rates[c] ?? suggested[c] ?? "1", () => crypto.randomUUID(), new Date().toISOString(),
    );
    const message = [counts.import && `${counts.import} added`, counts.replace && `${counts.replace} replaced`, counts.skip && `${counts.skip} skipped`]
      .filter(Boolean)
      .join(", ");
    const saved = await mutate({ type: "transactions.import", transactions: resolved }, `Import finished: ${message}`);
    setSaving(false);
    if (saved) onDone();
  };

  return (
    <section aria-labelledby="review-title" className="space-y-5">
      <div>
        <h2 id="review-title" className="text-2xl font-semibold">Review before saving</h2>
        <p className="mt-1 text-muted-foreground">
          {rows.length} {rows.length === 1 ? "transaction" : "transactions"} found. Nothing is saved until you confirm.
        </p>
      </div>

      {batch.issues.length > 0 && (
        <details className="rounded-xl border border-warning/50 bg-card p-5">
          <summary className="cursor-pointer font-semibold">
            {batch.issues.length} {batch.issues.length === 1 ? "item" : "items"} left out
          </summary>
          <ul className="mt-3 space-y-1 text-sm">
            {batch.issues.slice(0, 50).map((issue, i) => (
              <li key={i} className="wrap-anywhere">
                <strong className="font-semibold">{issue.label}:</strong> {issue.message}
              </li>
            ))}
            {batch.issues.length > 50 && <li>and {batch.issues.length - 50} more</li>}
          </ul>
        </details>
      )}

      {foreign.length > 0 && (
        <div className="grid gap-4 rounded-xl border bg-card p-5 sm:grid-cols-2 xl:grid-cols-3">
          {foreign.map((c) => {
            const value = rates[c] ?? suggested[c]!;
            return (
              <FormField
                key={c}
                label={`${trip.homeCurrency} per 1 ${c}`}
                hint="Not a live rate. Match it to your statement."
                error={isValidRate(value) ? undefined : "Enter a rate above zero"}
              >
                {(control) => (
                  <Input {...control} inputMode="decimal" autoComplete="off" value={value} onChange={(e) => setRates({ ...rates, [c]: e.target.value.trim() })} />
                )}
              </FormField>
            );
          })}
        </div>
      )}

      {rows.length > 0 && (
        <ul className="divide-y rounded-xl border bg-card" data-testid="review-list">
          {rows.slice(0, shown).map(({ candidate, match, existing, resolution, home }) => (
            <li
              key={candidate.key}
              className="grid gap-x-4 gap-y-3 p-4 sm:px-5 md:grid-cols-[minmax(0,1fr)_auto_10rem_11rem] md:items-center"
            >
              <div className="min-w-0">
                <p className={`font-medium wrap-anywhere ${resolution === "skip" ? "text-muted-foreground" : ""}`}>{candidate.merchant}</p>
                <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                  {formatDate(candidate.date)}
                  {candidate.kind === "refund" && <Badge variant="secondary">Refund</Badge>}
                  {candidate.status === "pending" && <Badge variant="outline">Pending</Badge>}
                </p>
                {match && (
                  <p className="mt-1.5 text-sm">
                    <strong className="font-semibold text-warning">{LEVELS[match.level]}.</strong> {match.reason}.
                    {existing && ` Matches ${existing.merchant}, ${formatDate(existing.date)}.`}
                  </p>
                )}
              </div>
              <div className="tabular-nums md:text-right">
                <p className="font-medium">{formatMoney(candidate.amountMinor, candidate.currency)}</p>
                {candidate.currency !== trip.homeCurrency && (
                  <p className="text-sm text-muted-foreground">{formatMoney(home, trip.homeCurrency)}</p>
                )}
              </div>
              <NativeSelect
                aria-label={`Category for ${candidate.merchant}`}
                value={existing && resolution === "replace" ? existing.category : candidate.category}
                disabled={resolution !== "import"}
                onChange={(e) => setCategories({ ...categories, [candidate.key]: e.target.value as Category })}
              >
                {CATEGORY_KEYS.map((key) => (
                  <NativeSelectOption key={key} value={key}>{CATEGORIES[key]}</NativeSelectOption>
                ))}
              </NativeSelect>
              <NativeSelect
                aria-label={`Action for ${candidate.merchant}`}
                value={resolution}
                onChange={(e) => setChoices({ ...choices, [candidate.key]: e.target.value as Resolution })}
              >
                <NativeSelectOption value="import">{match ? "Keep both" : "Import"}</NativeSelectOption>
                {existing && <NativeSelectOption value="replace">Update saved one</NativeSelectOption>}
                <NativeSelectOption value="skip">Skip</NativeSelectOption>
              </NativeSelect>
            </li>
          ))}
        </ul>
      )}
      {rows.length > shown && (
        <Button variant="outline" onClick={() => setShown(shown + PAGE)}>
          Show more ({rows.length - shown} left)
        </Button>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <p aria-live="polite">
          {counts.import} to add, {counts.replace} to update, {counts.skip} to skip
        </p>
        <div className="flex gap-2">
          <Button variant="outline" onClick={onDone}>Cancel</Button>
          <Button onClick={save} disabled={saving || badRate || saves === 0}>
            Save {saves} {saves === 1 ? "transaction" : "transactions"}
          </Button>
        </div>
      </div>
    </section>
  );
}
