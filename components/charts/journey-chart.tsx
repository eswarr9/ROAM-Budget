"use client";

import { useMemo, useState } from "react";
import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { spendTimeline, type TimelinePoint } from "@/lib/finance/calculations";
import { CURRENCIES } from "@/lib/finance/currency";
import { addDays, daysBetween, formatDate } from "@/lib/finance/dates";
import { formatMoney } from "@/lib/finance/money";
import type { Transaction, Trip } from "@/types";
import { axisAmount, axisTick, axisTicks, ChartTooltip } from "./chart-tooltip";

/** Running total from the first payment to the last, with departure and the budget marked. */
export function JourneyChart({ trip, transactions }: { trip: Trip; transactions: Transaction[] }) {
  const [range, setRange] = useState<"all" | "trip">("all");
  const currency = trip.homeCurrency;
  const exponent = CURRENCIES[currency].exponent;
  const points = useMemo(() => spendTimeline(trip, transactions), [trip, transactions]);
  const lastTripDay = daysBetween(trip.startDate, trip.endDate);

  const visible = useMemo(() => {
    if (range === "all") return points;
    const before = points.findLast((p) => p.day < 0);
    const start: TimelinePoint = { date: addDays(trip.startDate, -1), day: -1, total: before?.total ?? 0, items: [] };
    return [start, ...points.filter((p) => p.day >= 0)];
  }, [points, range, trip.startDate]);

  const peak = Math.max(trip.budgetMinor, ...points.map((p) => p.total));
  const ticks = axisTicks(peak, exponent);
  const last = points[points.length - 1];

  return (
    <div>
      <div role="group" aria-label="Chart range" className="mb-4 inline-flex gap-1 rounded-lg bg-muted p-1">
        {(["all", "trip"] as const).map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={range === value}
            onClick={() => setRange(value)}
            className="h-8 rounded-md px-3 text-sm font-medium text-muted-foreground aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-xs"
          >
            {value === "all" ? "Since first payment" : "On the trip"}
          </button>
        ))}
      </div>
      <div
        className="h-72"
        role="img"
        aria-label={`Running total rises to ${formatMoney(last.total, currency, { trim: true })} against a budget of ${formatMoney(trip.budgetMinor, currency, { trim: true })}. The expense list holds every figure.`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={visible} margin={{ top: 24, right: 12, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis
              dataKey="day"
              type="number"
              domain={["dataMin", "dataMax"]}
              tickFormatter={(day: number) => formatDate(addDays(trip.startDate, day), false)}
              tick={axisTick}
              tickLine={false}
              axisLine={{ stroke: "var(--border)" }}
              minTickGap={32}
            />
            <YAxis
              domain={[0, ticks[ticks.length - 1]]}
              ticks={ticks}
              tickFormatter={(v: number) => axisAmount(v, exponent)}
              tick={axisTick}
              tickLine={false}
              axisLine={false}
              width={48}
            />
            <Tooltip
              cursor={{ stroke: "var(--muted-foreground)" }}
              isAnimationActive={false}
              content={({ active, payload }) => {
                const point = payload?.[0]?.payload as TimelinePoint | undefined;
                if (!active || !point) return null;
                const shown = point.items.slice(0, 4);
                return (
                  <ChartTooltip
                    title={formatDate(point.date)}
                    rows={[
                      ...shown.map((i) => ({ label: i.merchant, value: formatMoney(i.amount, currency) })),
                      ...(point.items.length > 4 ? [{ label: `and ${point.items.length - 4} more`, value: "" }] : []),
                      { label: "Total so far", value: formatMoney(point.total, currency), strong: true },
                    ]}
                  />
                );
              }}
            />
            <ReferenceLine
              y={trip.budgetMinor}
              stroke="var(--foreground)"
              label={{ value: "Budget", position: "insideTopLeft", fill: "var(--foreground)", fontSize: 12, dy: -20 }}
            />
            <ReferenceLine
              x={0}
              stroke="var(--mark-alt)"
              label={{ value: "Departure", position: "insideTopRight", fill: "var(--foreground)", fontSize: 12 }}
            />
            {last.day > lastTripDay && <ReferenceLine x={lastTripDay} stroke="var(--mark-alt)" />}
            <Area
              type="stepAfter"
              dataKey="total"
              stroke="var(--mark)"
              strokeWidth={2}
              fill="var(--mark)"
              fillOpacity={0.12}
              isAnimationActive={false}
              activeDot={{ r: 5, stroke: "var(--card)", strokeWidth: 2, fill: "var(--mark)" }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
