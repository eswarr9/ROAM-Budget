import { describe, expect, it } from "vitest";
import { bookingStats, countdown, pickTip, TIPS, tipsFor } from "@/lib/bookings/insights";
import { demo } from "./helpers";

function thailand() {
  const { snapshot, trip } = demo();
  return { trip, bookings: snapshot.bookings.filter((b) => b.tripId === trip.id) };
}

describe("booking highlights", () => {
  it("counts down to the next booking, skipping cancelled ones", () => {
    const { trip, bookings } = thailand();
    const before = countdown(trip, bookings, "2026-07-01");
    expect(before).toMatchObject({ kind: "next", days: 9 });
    expect(before.kind === "next" && before.booking.title).toBe("Baan Chao Phraya Hotel");

    const midTrip = countdown(trip, bookings, "2026-07-14");
    expect(midTrip).toMatchObject({ kind: "next", days: 0 });
    expect(midTrip.kind === "next" && midTrip.booking.title).toBe("Kata Palms Guesthouse");

    const withoutPhuket = bookings.map((b) => (b.title === "Kata Palms Guesthouse" ? { ...b, status: "cancelled" as const } : b));
    const skipped = countdown(trip, withoutPhuket, "2026-07-14");
    expect(skipped.kind === "next" && skipped.booking.title).toBe("Andaman Island Day Tour");
  });

  it("says how long ago the trip ended, or that nothing is left", () => {
    const { trip, bookings } = thailand();
    expect(countdown(trip, bookings, "2026-12-10")).toEqual({ kind: "ended", days: 144 });
    expect(countdown(trip, bookings, "2026-07-17")).toEqual({ kind: "none" });
  });

  it("adds up nights, flights and activities", () => {
    const { bookings } = thailand();
    expect(bookingStats(bookings)).toEqual({ nights: 9, stays: 2, flights: 1, activities: 1 });
    expect(bookingStats(bookings.map((b) => ({ ...b, status: "cancelled" as const })))).toEqual({ nights: 0, stays: 0, flights: 0, activities: 0 });
  });

  it("only offers tips that fit the trip's bookings", () => {
    const { bookings } = thailand();
    const tips = tipsFor(bookings);
    expect(tips.some((t) => t.for === "transport")).toBe(false);
    expect(tips.some((t) => t.for === "flight")).toBe(true);
    expect(tipsFor([]).every((t) => !t.for)).toBe(true);
  });

  it("always shuffles to a different tip", () => {
    for (const random of [0, 0.25, 0.5, 0.999]) {
      for (let current = 0; current < TIPS.length; current++) {
        const next = pickTip(TIPS, current, random);
        expect(next).not.toBe(current);
        expect(next).toBeGreaterThanOrEqual(0);
        expect(next).toBeLessThan(TIPS.length);
      }
    }
    expect(pickTip(TIPS.slice(0, 1), 0, 0.5)).toBe(0);
  });
});
