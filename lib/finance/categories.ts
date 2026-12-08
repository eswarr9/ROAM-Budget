export const CATEGORIES = {
  flights: "Flights",
  accommodation: "Accommodation",
  visa: "Visa & documents",
  insurance: "Insurance",
  transport: "Local transport",
  food: "Food & drink",
  activities: "Activities",
  shopping: "Shopping",
  connectivity: "SIM & data",
  other: "Other",
} as const;

export type Category = keyof typeof CATEGORIES;
export const CATEGORY_KEYS = Object.keys(CATEGORIES) as [Category, ...Category[]];

/** Keyword rules for imported descriptions. First match wins; the user can change the result. */
const RULES: [Category, RegExp][] = [
  ["visa", /\b(visa (application|fee|service)|e-?visa|vfs|consulate|embassy|passport|immigration)\b/i],
  ["insurance", /\b(insurance|insure|assurance|cover policy)\b/i],
  ["connectivity", /\b(e-?sim|sim card|roaming|telecom|mobile data)\b/i],
  ["flights", /\b(air(ways|lines?|asia)|flights?|fly[a-z]*|emirates|aviation)\b/i],
  ["accommodation", /\b(hotel|hostel|resort|villa|guesthouse|lodge|inn|suites|stay|accommodation)\b/i],
  ["transport", /\b(taxi|cab|uber|careem|grab|metro|rail|train|bus|ferry|tuk.?tuk|transfer|car rental|fuel)\b/i],
  ["activities", /\b(tour|museum|palace|temple|ticket|snorkel\w*|diving|excursion|cruise|class|spa|massage|park)\b/i],
  ["food", /\b(restaurant|cafe|café|coffee|bistro|kitchen|dinner|lunch|breakfast|food|eatery|bar|grill|bakery|noodle\w*)\b/i],
  ["shopping", /\b(market|mall|shop|store|boutique|souvenirs?|duty free|mart)\b/i],
];

export function guessCategory(text: string): Category {
  return RULES.find(([, pattern]) => pattern.test(text))?.[0] ?? "other";
}
