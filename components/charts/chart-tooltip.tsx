export function ChartTooltip({ title, rows }: { title: string; rows: { label: string; value: string; strong?: boolean }[] }) {
  return (
    <div className="max-w-72 rounded-lg border bg-popover px-3 py-2 text-sm text-popover-foreground shadow-md">
      <p className="mb-1 font-semibold">{title}</p>
      <dl className="space-y-0.5">
        {rows.map((row, i) => (
          <div key={i} className="flex justify-between gap-4">
            <dt className={row.strong ? "" : "min-w-0 truncate text-muted-foreground"}>{row.label}</dt>
            <dd className={`whitespace-nowrap tabular-nums ${row.strong ? "font-semibold" : ""}`}>{row.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export const axisTick = { fill: "var(--muted-foreground)", fontSize: 12 };

/** Evenly spaced round ticks from zero to just past `max`, in minor units. */
export function axisTicks(max: number, exponent: number): number[] {
  const unit = 10 ** exponent;
  const rough = Math.max(max / unit, 1) / 5;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= rough)!;
  return Array.from({ length: Math.ceil(max / unit / step - 1e-9) + 1 }, (_, i) => Math.round(i * step * unit));
}

/** Axis label in whole units of the home currency: 5,000 or 12K. */
export function axisAmount(minor: number, exponent: number): string {
  const value = minor / 10 ** exponent;
  return value >= 10_000
    ? new Intl.NumberFormat("en-GB", { notation: "compact", maximumFractionDigits: 1 }).format(value)
    : new Intl.NumberFormat("en-GB", { maximumFractionDigits: 0 }).format(value);
}
