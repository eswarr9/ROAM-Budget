/** Currencies offered in the UI, with ISO 4217 minor-unit exponents. */
export const CURRENCIES = {
  AED: { name: "UAE dirham", exponent: 2 },
  AUD: { name: "Australian dollar", exponent: 2 },
  BHD: { name: "Bahraini dinar", exponent: 3 },
  CAD: { name: "Canadian dollar", exponent: 2 },
  CHF: { name: "Swiss franc", exponent: 2 },
  CNY: { name: "Chinese yuan", exponent: 2 },
  EUR: { name: "Euro", exponent: 2 },
  GBP: { name: "British pound", exponent: 2 },
  IDR: { name: "Indonesian rupiah", exponent: 2 },
  INR: { name: "Indian rupee", exponent: 2 },
  JPY: { name: "Japanese yen", exponent: 0 },
  KRW: { name: "South Korean won", exponent: 0 },
  KWD: { name: "Kuwaiti dinar", exponent: 3 },
  MYR: { name: "Malaysian ringgit", exponent: 2 },
  OMR: { name: "Omani rial", exponent: 3 },
  QAR: { name: "Qatari riyal", exponent: 2 },
  SAR: { name: "Saudi riyal", exponent: 2 },
  SGD: { name: "Singapore dollar", exponent: 2 },
  THB: { name: "Thai baht", exponent: 2 },
  TRY: { name: "Turkish lira", exponent: 2 },
  USD: { name: "US dollar", exponent: 2 },
  VND: { name: "Vietnamese dong", exponent: 0 },
} as const;

export type CurrencyCode = keyof typeof CURRENCIES;
export const CURRENCY_CODES = Object.keys(CURRENCIES) as [CurrencyCode, ...CurrencyCode[]];

export function isCurrencyCode(value: string): value is CurrencyCode {
  return Object.hasOwn(CURRENCIES, value);
}

/**
 * Indicative AED value of one unit of each currency. These are fixed
 * approximations used only to pre-fill the rate field; they are not live rates
 * and the UI says so. The rate saved on a transaction is whatever the user
 * confirms.
 */
const INDICATIVE_AED: Record<CurrencyCode, number> = {
  AED: 1, AUD: 2.4, BHD: 9.74, CAD: 2.67, CHF: 4.5, CNY: 0.51, EUR: 4.2,
  GBP: 4.9, IDR: 0.00022, INR: 0.042, JPY: 0.024, KRW: 0.0026, KWD: 11.95,
  MYR: 0.87, OMR: 9.54, QAR: 1.009, SAR: 0.979, SGD: 2.82, THB: 0.11,
  TRY: 0.087, USD: 3.6725, VND: 0.00014,
};

/** Decimal string: how many units of `to` one unit of `from` buys. */
export function indicativeRate(from: CurrencyCode, to: CurrencyCode): string {
  if (from === to) return "1";
  const rate = INDICATIVE_AED[from] / INDICATIVE_AED[to];
  const decimals = rate >= 1 ? 4 : Math.min(10, 4 + Math.ceil(-Math.log10(rate)));
  return rate.toFixed(decimals).replace(/\.?0+$/, "");
}
