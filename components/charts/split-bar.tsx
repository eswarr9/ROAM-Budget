/** One whole split into named parts. Names and amounts are always listed beneath the bar. */
export function SplitBar({ parts }: { parts: { label: string; value: number; display: string }[] }) {
  const fills = ["bg-mark", "bg-mark-alt", "bg-muted-foreground"];
  const total = parts.reduce((sum, p) => sum + Math.max(0, p.value), 0);
  return (
    <div>
      <div className="flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
        {parts.map((p, i) =>
          p.value > 0 ? <div key={p.label} className={fills[i]} style={{ width: `${(p.value / total) * 100}%` }} /> : null,
        )}
      </div>
      <dl className="mt-4 space-y-2">
        {parts.map((p, i) => (
          <div key={p.label} className="flex items-baseline justify-between gap-4">
            <dt className="flex items-center gap-2">
              <span className={`size-2.5 rounded-full ${fills[i]}`} aria-hidden="true" />
              {p.label}
            </dt>
            <dd className="tabular-nums">{p.display}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
