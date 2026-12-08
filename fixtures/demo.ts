import type { Booking, Snapshot, Transaction, Trip } from "@/types";

/*
 * Fictional data for demonstration mode. Merchants, references and people are
 * invented. Totals are never stored here: every figure in the UI is computed
 * from these rows, and tests/demo.test.ts pins what they must add up to.
 */

const uid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

export const THAILAND_ID = uid(1);
export const LISBON_ID = uid(2);

const thailand: Trip = {
  id: THAILAND_ID,
  name: "Summer in Thailand",
  destination: "Bangkok & Phuket, Thailand",
  startDate: "2026-07-10",
  endDate: "2026-07-19",
  homeCurrency: "AED",
  budgetMinor: 500_000,
  categoryBudgets: {
    flights: 170_000, accommodation: 100_000, visa: 30_000, insurance: 15_000, transport: 35_000,
    food: 50_000, activities: 50_000, shopping: 30_000, connectivity: 10_000, other: 10_000,
  },
  notes: "Ten days: four in Bangkok, six by the sea.",
  createdAt: "2026-05-10T08:00:00.000Z",
};

const lisbon: Trip = {
  id: LISBON_ID,
  name: "Lisbon in spring",
  destination: "Lisbon, Portugal",
  startDate: "2027-04-16",
  endDate: "2027-04-22",
  homeCurrency: "AED",
  budgetMinor: 780_000,
  categoryBudgets: { flights: 260_000, accommodation: 240_000, food: 120_000, activities: 80_000, visa: 40_000 },
  notes: "",
  createdAt: "2026-11-02T08:00:00.000Z",
};

const FLIGHT = uid(201);
const BANGKOK_HOTEL = uid(202);
const PHUKET_HOTEL = uid(203);
const ISLAND_TOUR = uid(204);
const ALFAMA_ROOMS = uid(205);
const TOUR_EXPENSE = uid(106);

const base = {
  tripId: THAILAND_ID, kind: "expense", currency: "AED", fxRate: "1", paymentMethod: "card", status: "settled",
  notes: "", refundOfId: null, bookingId: null, source: "manual", externalId: null,
} as const;
const baht = { ...base, currency: "THB", fxRate: "0.11" } as const;

type Row = Omit<Transaction, "createdAt">;

const rows: Row[] = [
  { ...base, id: uid(101), date: "2026-05-18", merchant: "Thailand visa application", category: "visa", amountMinor: 25_000 },
  { ...base, id: uid(102), date: "2026-05-22", merchant: "Saffron Air, Dubai to Bangkok return", category: "flights", amountMinor: 165_000, bookingId: FLIGHT },
  { ...base, id: uid(103), date: "2026-05-25", merchant: "Baan Chao Phraya Hotel", category: "accommodation", amountMinor: 62_000, bookingId: BANGKOK_HOTEL },
  { ...base, id: uid(104), date: "2026-05-26", merchant: "Wayfarer Travel Insurance", category: "insurance", amountMinor: 12_000 },
  { ...base, id: TOUR_EXPENSE, date: "2026-06-10", merchant: "Andaman Island Day Tour", category: "activities", amountMinor: 26_000, bookingId: ISLAND_TOUR },
  { ...base, id: uid(107), kind: "refund", date: "2026-06-18", merchant: "Andaman Island Day Tour", category: "activities", amountMinor: 6_000, refundOfId: TOUR_EXPENSE, bookingId: ISLAND_TOUR, notes: "Lunch option removed" },
  { ...base, id: uid(105), date: "2026-07-05", merchant: "Nomad eSIM, 15 GB", category: "connectivity", amountMinor: 6_000 },

  { ...baht, id: uid(108), date: "2026-07-10", merchant: "Taxi from Suvarnabhumi Airport", category: "transport", amountMinor: 40_000, paymentMethod: "cash" },
  { ...baht, id: uid(109), date: "2026-07-10", merchant: "Yaowarat street food", category: "food", amountMinor: 30_000, paymentMethod: "cash" },
  { ...baht, id: uid(110), date: "2026-07-11", merchant: "Grand Palace tickets", category: "activities", amountMinor: 100_000 },
  { ...baht, id: uid(111), date: "2026-07-12", merchant: "Rim Nam Kitchen", category: "food", amountMinor: 120_000 },
  { ...baht, id: uid(112), date: "2026-07-13", merchant: "Talad Noi night market", category: "shopping", amountMinor: 110_000, paymentMethod: "cash" },
  { ...baht, id: uid(113), date: "2026-07-14", merchant: "Kata Palms Guesthouse", category: "accommodation", amountMinor: 250_000, bookingId: PHUKET_HOTEL },
  { ...baht, id: uid(114), date: "2026-07-15", merchant: "Phi Phi ferry", category: "transport", amountMinor: 90_000 },
  { ...baht, id: uid(115), date: "2026-07-15", merchant: "Snorkel gear rental", category: "activities", amountMinor: 50_000, paymentMethod: "cash" },
  { ...baht, id: uid(116), date: "2026-07-16", merchant: "Lotus Garden massage", category: "activities", amountMinor: 60_000, paymentMethod: "cash" },
  { ...baht, id: uid(117), date: "2026-07-17", merchant: "Kata Pier Seafood", category: "food", amountMinor: 90_000 },
  { ...baht, id: uid(118), date: "2026-07-19", merchant: "Morning Tide Cafe", category: "food", amountMinor: 24_000 },
  { ...baht, id: uid(119), date: "2026-07-19", merchant: "Last taxi to the airport", category: "transport", amountMinor: 36_000, paymentMethod: "cash" },

  { ...baht, id: uid(120), date: "2026-07-19", merchant: "Kata Palms minibar", category: "food", amountMinor: 35_000, status: "pending", notes: "Waiting for the hotel to post the charge" },
  { ...baht, id: uid(121), kind: "refund", date: "2026-07-19", merchant: "Kata Palms key deposit", category: "accommodation", amountMinor: 50_000, status: "pending" },

  { ...base, id: uid(130), tripId: LISBON_ID, date: "2026-11-14", merchant: "Tejo Airways, Dubai to Lisbon return", category: "flights", amountMinor: 238_000 },
  { ...base, id: uid(131), tripId: LISBON_ID, date: "2026-11-20", merchant: "Alfama Rooftop Rooms, deposit", category: "accommodation", amountMinor: 12_000, currency: "EUR", fxRate: "4.2", bookingId: ALFAMA_ROOMS },
];

const bookingBase = {
  tripId: THAILAND_ID, currency: "AED", status: "confirmed", notes: "", createdAt: "2026-05-26T08:00:00.000Z",
} as const;

const bookings: Booking[] = [
  { ...bookingBase, id: FLIGHT, type: "flight", title: "Dubai to Bangkok return", provider: "Saffron Air", reference: "SFA7K2", startDate: "2026-07-10", endDate: "2026-07-19", amountMinor: 165_000 },
  { ...bookingBase, id: BANGKOK_HOTEL, type: "stay", title: "Baan Chao Phraya Hotel", provider: "Booked direct", reference: "BCP-20418", startDate: "2026-07-10", endDate: "2026-07-14", amountMinor: 62_000 },
  { ...bookingBase, id: PHUKET_HOTEL, type: "stay", title: "Kata Palms Guesthouse", provider: "Booked direct", reference: "KP-0714", startDate: "2026-07-14", endDate: "2026-07-19", amountMinor: 250_000, currency: "THB" },
  { ...bookingBase, id: ISLAND_TOUR, type: "activity", title: "Andaman Island Day Tour", provider: "Andaman Day Trips", reference: "ADT-5521", startDate: "2026-07-16", endDate: null, amountMinor: 20_000 },
  { ...bookingBase, id: ALFAMA_ROOMS, tripId: LISBON_ID, type: "stay", title: "Alfama Rooftop Rooms", provider: "Booked direct", reference: "ARR-1182", startDate: "2027-04-16", endDate: "2027-04-22", amountMinor: 54_000, currency: "EUR", createdAt: "2026-11-20T08:00:00.000Z" },
];

export function createDemoSnapshot(): Snapshot {
  return structuredClone({
    trips: [thailand, lisbon],
    transactions: rows.map((r) => ({ ...r, createdAt: `${r.date}T09:00:00.000Z` })),
    bookings,
    dismissedPairs: [],
  });
}
