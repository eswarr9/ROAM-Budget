import { createDemoSnapshot, THAILAND_ID } from "@/fixtures/demo";
import { signedHomeAmount, summarizeTrip } from "@/lib/finance/calculations";
import { formatDate } from "@/lib/finance/dates";
import { formatMoney } from "@/lib/finance/money";

/** Which demo payments to show as stops, from the first visa payment to the last taxi. */
const STOPS: [match: string, label: string][] = [
  ["Thailand visa", "Visa"],
  ["Saffron Air", "Flights"],
  ["Baan Chao", "Bangkok hotel"],
  ["Taxi from", "Airport taxi"],
  ["Grand Palace", "Grand Palace"],
  ["Kata Palms Guesthouse", "Phuket stay"],
  ["Phi Phi ferry", "Ferry"],
  ["Last taxi", "Last taxi"],
];

/** The sample trip drawn as a route: each payment is a stop, and the running total climbs along the way. */
export function RouteLedger() {
  const snapshot = createDemoSnapshot();
  const trip = snapshot.trips.find((t) => t.id === THAILAND_ID)!;
  const summary = summarizeTrip(trip, snapshot.transactions);
  const money = (minor: number) => formatMoney(minor, trip.homeCurrency, { trim: true });

  const stops = new Map<string, { label: string; amount: string; total: number; date: string; departed: boolean }>();
  let total = 0;
  for (const tx of snapshot.transactions) {
    if (tx.tripId !== trip.id || tx.status !== "settled") continue;
    total += signedHomeAmount(tx, trip);
    const stop = STOPS.find(([match]) => tx.merchant.startsWith(match));
    if (stop) {
      stops.set(tx.id, {
        label: stop[1], amount: formatMoney(tx.amountMinor, tx.currency, { trim: true }), total, date: tx.date,
        departed: tx.date >= trip.startDate,
      });
    }
  }
  const list = [...stops.values()];
  const share = (value: number) => Math.round((value / summary.budget) * 100);

  return (
    <figure className="bg-deep text-deep-foreground">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-8 sm:py-14">
        <figcaption className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-1">
          <span className="font-heading text-xl font-semibold">{trip.name}, a sample trip</span>
          <span className="text-deep-muted">
            {money(summary.spent)} of {money(summary.budget)} spent
          </span>
        </figcaption>

        {/* Wide screens: columns rise with the running total. */}
        <ol className="mt-8 hidden grid-cols-8 lg:grid">
          {list.map((stop, i) => {
            const height = share(stop.total) * 2;
            return (
              <li key={stop.label} className="flex flex-col">
                <div className="relative flex h-56 items-end">
                  <div
                    className={`relative w-full border-t-2 ${stop.departed ? "border-[#f5b65b] bg-[#f5b65b]/12" : "border-[#7fd3c8] bg-[#7fd3c8]/12"}`}
                    style={{ height: `${height}px` }}
                  >
                    <span className={`absolute -top-[7px] left-0 size-3 rounded-full ring-4 ring-deep ${stop.departed ? "bg-[#f5b65b]" : "bg-[#7fd3c8]"}`} />
                    <span className="absolute -top-8 left-0 text-sm whitespace-nowrap">{money(stop.total)}</span>
                  </div>
                  {i > 0 && stop.departed && !list[i - 1].departed && (
                    <span className="absolute inset-y-0 left-0 border-l border-dashed border-deep-muted">
                      <span className="absolute top-0 left-2 text-sm text-deep-muted">Departure</span>
                    </span>
                  )}
                </div>
                <div className="border-t border-white/20 pt-3 pr-3">
                  <p className="font-semibold">{stop.label}</p>
                  <p className="text-sm">{stop.amount}</p>
                  <p className="text-sm text-deep-muted">{formatDate(stop.date, false)}</p>
                </div>
              </li>
            );
          })}
        </ol>

        {/* Small screens: the same route, read downwards. */}
        <ol className="mt-6 lg:hidden">
          {list.map((stop, i) => (
            <li key={stop.label} className="relative grid grid-cols-[1.5rem_1fr_auto] gap-x-3 pb-5 last:pb-0">
              <span className="relative">
                {i < list.length - 1 && <span className="absolute top-3 -bottom-8 left-[5px] w-0.5 bg-white/20" />}
                <span className={`absolute top-1.5 left-0 size-3 rounded-full ${stop.departed ? "bg-[#f5b65b]" : "bg-[#7fd3c8]"}`} />
              </span>
              <span>
                <span className="block font-semibold">{stop.label}</span>
                <span className="text-sm text-deep-muted">{formatDate(stop.date, false)}</span>
              </span>
              <span className="text-right">
                <span className="block">{stop.amount}</span>
                <span className="text-sm text-deep-muted">{money(stop.total)} so far</span>
              </span>
            </li>
          ))}
        </ol>
      </div>
    </figure>
  );
}
