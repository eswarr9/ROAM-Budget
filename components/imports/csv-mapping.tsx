"use client";

import { FormField } from "@/components/form-field";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { CsvMapping, CsvTable, DateFormat, DecimalStyle } from "@/lib/imports/csv";

type ColumnKey = "date" | "description" | "amount" | "debit" | "credit" | "currency" | "reference";

/** Lets the user correct what was detected. The review below updates as they change it. */
export function CsvMappingForm({
  table,
  mapping,
  onChange,
}: {
  table: CsvTable;
  mapping: CsvMapping;
  onChange: (mapping: CsvMapping) => void;
}) {
  const split = mapping.amount < 0;
  const column = (key: ColumnKey, label: string, required = false) => (
    <FormField key={key} label={label}>
      {(c) => (
        <NativeSelect {...c} value={mapping[key]} onChange={(e) => onChange({ ...mapping, [key]: Number(e.target.value) })}>
          <NativeSelectOption value={-1}>{required ? "Choose a column" : "None"}</NativeSelectOption>
          {table.headers.map((header, i) => (
            <NativeSelectOption key={i} value={i}>{header}</NativeSelectOption>
          ))}
        </NativeSelect>
      )}
    </FormField>
  );

  return (
    <details className="group rounded-xl border bg-card p-5" open={mapping.description < 0 || (split && mapping.debit < 0)}>
      <summary className="cursor-pointer font-semibold">Columns and formats</summary>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {column("date", "Date", true)}
        {column("description", "Description", true)}
        {column("currency", "Currency")}
        {column("reference", "Reference")}
        <FormField label="Amounts are in">
          {(c) => (
            <NativeSelect
              {...c}
              value={split ? "split" : "single"}
              onChange={(e) =>
                onChange(
                  e.target.value === "split"
                    ? { ...mapping, amount: -1 }
                    : { ...mapping, amount: Math.max(mapping.debit, mapping.credit, 0), debit: -1, credit: -1 },
                )
              }
            >
              <NativeSelectOption value="single">One column</NativeSelectOption>
              <NativeSelectOption value="split">Separate debit and credit</NativeSelectOption>
            </NativeSelect>
          )}
        </FormField>
        {split ? [column("debit", "Debit (spent)", true), column("credit", "Credit (refunded)")] : column("amount", "Amount", true)}
        {!split && (
          <FormField label="Spending is shown as">
            {(c) => (
              <NativeSelect {...c} value={mapping.spendingSign} onChange={(e) => onChange({ ...mapping, spendingSign: e.target.value as CsvMapping["spendingSign"] })}>
                <NativeSelectOption value="negative">Negative amounts</NativeSelectOption>
                <NativeSelectOption value="positive">Positive amounts</NativeSelectOption>
              </NativeSelect>
            )}
          </FormField>
        )}
        <FormField label="Date format">
          {(c) => (
            <NativeSelect {...c} value={mapping.dateFormat} onChange={(e) => onChange({ ...mapping, dateFormat: e.target.value as DateFormat })}>
              <NativeSelectOption value="dmy">Day / month / year</NativeSelectOption>
              <NativeSelectOption value="mdy">Month / day / year</NativeSelectOption>
              <NativeSelectOption value="ymd">Year / month / day</NativeSelectOption>
            </NativeSelect>
          )}
        </FormField>
        <FormField label="Decimal mark">
          {(c) => (
            <NativeSelect {...c} value={mapping.decimals} onChange={(e) => onChange({ ...mapping, decimals: e.target.value as DecimalStyle })}>
              <NativeSelectOption value="dot">1,234.50</NativeSelectOption>
              <NativeSelectOption value="comma">1.234,50</NativeSelectOption>
            </NativeSelect>
          )}
        </FormField>
      </div>
    </details>
  );
}
