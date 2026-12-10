import { daysBetween } from "@/lib/finance/dates";
import type { Booking, BookingType, Trip } from "@/types";

export type Countdown =
  | { kind: "next"; booking: Booking; days: number }
  | { kind: "ended"; days: number }
  | { kind: "none" };

/** The next booking that has not started, or how long ago the trip ended. Cancelled bookings never count. */
export function countdown(trip: Pick<Trip, "endDate">, bookings: Booking[], today: string): Countdown {
  const next = bookings
    .filter((b) => b.status !== "cancelled" && b.startDate >= today)
    .sort((a, b) => a.startDate.localeCompare(b.startDate) || a.title.localeCompare(b.title))[0];
  if (next) return { kind: "next", booking: next, days: daysBetween(today, next.startDate) };
  if (trip.endDate < today) return { kind: "ended", days: daysBetween(trip.endDate, today) };
  return { kind: "none" };
}

export interface BookingStats {
  nights: number;
  stays: number;
  flights: number;
  activities: number;
}

export function bookingStats(bookings: Booking[]): BookingStats {
  const live = bookings.filter((b) => b.status !== "cancelled");
  const count = (type: BookingType) => live.filter((b) => b.type === type).length;
  return {
    nights: live.reduce((sum, b) => (b.type === "stay" && b.endDate ? sum + Math.max(0, daysBetween(b.startDate, b.endDate)) : sum), 0),
    stays: count("stay"),
    flights: count("flight"),
    activities: count("activity"),
  };
}

export interface Tip {
  text: string;
  /** Shown only when the trip has a booking of this type. Without one, the tip suits any trip. */
  for?: BookingType;
}

export const TIPS: readonly Tip[] = [
  { for: "flight", text: "Screenshot your boarding pass. Airport Wi-Fi has a habit of vanishing right at the gate." },
  { for: "flight", text: "Check the baggage allowance on your ticket while you pack, not at the check-in desk." },
  { for: "flight", text: "Keep the booking reference somewhere you can reach offline. It is the first thing every airline desk asks for." },
  { for: "stay", text: "Landing late? Message the hotel the day before so they hold the room." },
  { for: "stay", text: "Take a quick photo of the room when you arrive. It settles any deposit question at checkout." },
  { for: "stay", text: "Ask at check-in whether the deposit is a hold or a charge, so you know when to expect it back." },
  { for: "activity", text: "Read the cancellation window on tours. The weather changes faster than refund policies." },
  { for: "transport", text: "Carry a few small notes in the local currency. Few taxi drivers can change a big one." },
  { text: "Leave one afternoon unplanned. The best part of a trip is often the thing nobody booked." },
  { text: "Keep a copy of your passport somewhere other than inside your passport." },
  { text: "Save the local emergency number in your phone before you need it." },
  { text: "Pending refunds are easy to forget. Mark them received here the day the money lands." },
];

export function tipsFor(bookings: Booking[]): Tip[] {
  const types = new Set(bookings.filter((b) => b.status !== "cancelled").map((b) => b.type));
  return TIPS.filter((tip) => !tip.for || types.has(tip.for));
}

/** A different tip from the current one, picked with `random` (0 to 1). */
export function pickTip(tips: readonly Tip[], current: number | null, random: number): number {
  if (tips.length <= 1) return 0;
  const offset = 1 + Math.floor(random * (tips.length - 1));
  return current === null ? Math.floor(random * tips.length) : (current + offset) % tips.length;
}
