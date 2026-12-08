import { CURRENCIES, type CurrencyCode } from "./currency";

/*
 * Money is an integer number of minor units (fils, satang, cents). Exchange
 * rates are decimal strings. Conversion runs in BigInt, so binary
 * floating-point never touches an amount.
 */

/** Ceiling for one amount: keeps sums of many thousands of rows within safe integers. */
export const MAX_AMOUNT_MINOR = 100_000_000_000;

export const RATE_PATTERN = /^\d{1,9}(\.\d{1,10})?$/;

export class MoneyError extends Error {}

function pow10(n: number): bigint {
  return BigInt(10) ** BigInt(n);
}

/** Integer division rounding half away from zero. */
function divideRounded(numerator: bigint, denominator: bigint): bigint {
  const zero = BigInt(0);
  const negative = numerator < zero;
  const abs = negative ? -numerator : numerator;
  const rounded = (abs * BigInt(2) + denominator) / (denominator * BigInt(2));
  return negative ? -rounded : rounded;
}

/**
 * Parse a plain decimal ("1234.5", "-12") into minor units. Returns null when
 * the text is not a number or has more decimals than the currency allows.
 */
export function parseAmount(text: string, currency: CurrencyCode): number | null {
  const match = /^([+-])?(\d+)(?:\.(\d*))?$/.exec(text.trim().replace(/,(?=\d{3}(\D|$))/g, ""));
  if (!match) return null;
  const exponent = CURRENCIES[currency].exponent;
  const fraction = (match[3] ?? "").replace(/0+$/, "");
  if (fraction.length > exponent) return null;
  const minor = Number(BigInt(match[2] + fraction.padEnd(exponent, "0")));
  if (minor > MAX_AMOUNT_MINOR) return null;
  return match[1] === "-" && minor !== 0 ? -minor : minor;
}

/** Minor units to a plain decimal string suitable for inputs and CSV. */
export function toDecimal(minor: number, currency: CurrencyCode): string {
  const exponent = CURRENCIES[currency].exponent;
  const digits = String(Math.abs(minor)).padStart(exponent + 1, "0");
  const sign = minor < 0 ? "-" : "";
  if (exponent === 0) return sign + digits;
  return `${sign}${digits.slice(0, -exponent)}.${digits.slice(-exponent)}`;
}

export function isValidRate(rate: string): boolean {
  return RATE_PATTERN.test(rate) && /[1-9]/.test(rate);
}

/** Convert minor units of `from` into minor units of `to`; `rate` is `to` per one `from`. */
export function convertMinor(
  amountMinor: number,
  from: CurrencyCode,
  to: CurrencyCode,
  rate: string,
): number {
  if (!Number.isSafeInteger(amountMinor)) throw new MoneyError("Amount must be a whole number of minor units");
  if (from === to) return amountMinor;
  if (!isValidRate(rate)) throw new MoneyError("Invalid exchange rate");
  const [whole, fraction = ""] = rate.split(".");
  const numerator = BigInt(amountMinor) * BigInt(whole + fraction) * pow10(CURRENCIES[to].exponent);
  const denominator = pow10(fraction.length + CURRENCIES[from].exponent);
  const result = Number(divideRounded(numerator, denominator));
  if (!Number.isSafeInteger(result)) throw new MoneyError("Converted amount is too large");
  return result;
}

/** Percentage with one decimal, computed on integers. Null when there is no base. */
export function percentOf(part: number, whole: number): number | null {
  if (whole <= 0) return null;
  return Math.round((part * 1000) / whole) / 10;
}

const formatters = new Map<string, Intl.NumberFormat>();

/** "AED 1,650.00". `trim` drops the decimals when they are all zero. */
export function formatMoney(
  minor: number,
  currency: CurrencyCode,
  options: { trim?: boolean; sign?: boolean } = {},
): string {
  const exponent = CURRENCIES[currency].exponent;
  const decimals = options.trim && minor % 10 ** exponent === 0 ? 0 : exponent;
  const key = String(decimals);
  let formatter = formatters.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat("en-GB", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
    formatters.set(key, formatter);
  }
  const sign = minor < 0 ? "−" : options.sign && minor > 0 ? "+" : "";
  return `${sign}${currency} ${formatter.format(Math.abs(minor) / 10 ** exponent)}`;
}
