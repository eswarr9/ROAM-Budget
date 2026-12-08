"use client";

import { useMemo } from "react";
import { Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { signedHomeAmount } from "@/lib/finance/calculations";
import { CURRENCIES } from "@/lib/finance/currency";
import { addDays, formatDate } from "@/lib/finance/dates";
import { formatMoney } from "@/lib/finance/money";
import type { Transaction, Trip } from "@/types";
import { axisAmount, axisTick, axisTicks, ChartTooltip } from "./chart-tooltip";

const MAX_DAYS = 92;

/** Settled spending for each day of the trip. */
export function DailyChart({
  trip,
  transactions,
  days,
  average,
}: {
  trip: Trip;
  transactions: Transaction[];
  days: number;
  average: number;
}) {
  const currency = trip.homeCurrency;
  const data = useMemo(() => {
    const totals = new Map<string, number>();
    for (const tx of transactions) {
      if (tx.status === "settled") totals.set(tx.date, (totals.get(tx.date) ?? 0) + signedHomeAmount(tx, trip));
    }
    return Array.from({ length: Math.min(days, MAX_DAYS) }, (_, i) => {
      const date = addDays(trip.startDate, i);
      return { date, total: totals.get(date) ?? 0 };
    });
  }, [trip, transactions, days]);

  const exponent = CURRENCIES[currency].exponent;
  const ticks = axisTicks(Math.max(0, ...data.map((d) => d.total)), exponent);

  return (
    <div className="h-56" role="img" aria-label={`Spending per trip day, averaging ${formatMoney(average, currency)}.`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis
            dataKey="date"
            tickFormatter={(d: string) => formatDate(d, false)}
            tick={axisTick}
            tickLine={false}
            axisLine={{ stroke: "var(--border)" }}
            minTickGap={16}
          />
          <YAxis
            domain={[Math.min(0, ...data.map((d) => d.total)), ticks[ticks.length - 1]]}
            ticks={ticks}
            tickFormatter={(v: number) => axisAmount(v, exponent)}
            tick={axisTick}
            tickLine={false}
            axisLine={false}
            width={48}
          />
          <Tooltip
            cursor={{ fill: "var(--muted)" }}
            isAnimationActive={false}
            content={({ active, payload }) => {
              const day = payload?.[0]?.payload as (typeof data)[number] | undefined;
              if (!active || !day) return null;
              return <ChartTooltip title={formatDate(day.date)} rows={[{ label: "Spent", value: formatMoney(day.total, currency), strong: true }]} />;
            }}
          />
          {average > 0 && <ReferenceLine
              y={average}
              stroke="var(--mark-alt)"
              label={{ value: "Average", position: "insideTopRight", fill: "var(--foreground)", fontSize: 12, dy: -18 }}
            />}
          <Bar dataKey="total" fill="var(--mark)" maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
