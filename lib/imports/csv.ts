import Papa from "papaparse";
import { isCurrencyCode } from "@/lib/finance/currency";
import { isIsoDate } from "@/lib/finance/dates";
import { parseAmount } from "@/lib/finance/money";
import { MAX_IMPORT_ROWS } from "@/lib/finance/schemas";
import type { CurrencyCode } from "@/types";
import { makeCandidate, type ImportBatch } from "./candidate";
import { cleanText } from "./text";

export const MAX_CSV_BYTES = 2 * 1024 * 1024;
const MAX_COLUMNS = 60;

export interface CsvTable {
  headers: string[];
  rows: string[][];
}

export type DateFormat = "dmy" | "mdy" | "ymd";
export type DecimalStyle = "dot" | "comma";

/** Column indexes are -1 when the file has no such column. */
export interface CsvMapping {
  date: number;
  description: number;
  /** Either one signed amount column, or separate debit and credit columns. */
  amount: number;
  debit: number;
  credit: number;
  currency: number;
  reference: number;
  dateFormat: DateFormat;
  decimals: DecimalStyle;
  /** For a single amount column: which sign means money spent. */
  spendingSign: "negative" | "positive";
}

export class CsvError extends Error {}

const HEADERS = {
  date: /\b(date|datum|fecha)\b/i,
  description: /(description|details|narrative|merchant|payee|particulars|memo)/i,
  amount: /\b(amount|value)\b/i,
  debit: /\b(debit|withdrawals?|money out|paid out)\b/i,
  credit: /\b(credit|deposits?|money in|paid in)\b/i,
  currency: /\b(currency|ccy)\b/i,
  reference: /\b(reference|ref|transaction id|id)\b/i,
};

export function parseCsv(text: string): CsvTable {
  if (text.length > MAX_CSV_BYTES) throw new CsvError("The file is larger than 2 MB. Export a shorter date range.");
  if (text.includes("\u0000")) throw new CsvError("This does not look like a text CSV file.");
  const result = Papa.parse<string[]>(text.replace(/^﻿/, ""), {
    skipEmptyLines: "greedy",
    preview: MAX_IMPORT_ROWS + 50,
  });
  if (result.errors.some((e) => e.type === "Quotes")) {
    throw new CsvError("The file has an unclosed quote, so its rows cannot be read reliably.");
  }
  // Statements often open with account details: the header is the first row that names a date column.
  const start = result.data.slice(0, 40).findIndex((r) => r.length >= 3 && r.some((c) => HEADERS.date.test(c.trim())));
  if (start === -1) throw new CsvError("No header row with a date column was found.");
  const headers = result.data[start].map((h, i) => cleanText(h, 60) || `Column ${i + 1}`);
  if (headers.length > MAX_COLUMNS) throw new CsvError("The file has too many columns.");
  const rows = result.data.slice(start + 1);
  if (rows.length === 0) throw new CsvError("The file has a header but no transactions.");
  if (rows.length > MAX_IMPORT_ROWS) throw new CsvError(`Import up to ${MAX_IMPORT_ROWS} rows at a time.`);
  return { headers, rows };
}

const column = (row: string[], index: number) => (index >= 0 ? (row[index] ?? "").trim() : "");

export function detectMapping({ headers, rows }: CsvTable): CsvMapping {
  const find = (pattern: RegExp) => headers.findIndex((h) => pattern.test(h));
  const mapping: CsvMapping = {
    date: find(HEADERS.date),
    description: find(HEADERS.description),
    amount: find(HEADERS.amount),
    debit: find(HEADERS.debit),
    credit: find(HEADERS.credit),
    currency: find(HEADERS.currency),
    reference: find(HEADERS.reference),
    dateFormat: "dmy",
    decimals: "dot",
    spendingSign: "negative",
  };
  if (mapping.debit >= 0 && mapping.credit >= 0) mapping.amount = -1;
  else if (mapping.amount >= 0) mapping.debit = mapping.credit = -1;

  const dates = rows.map((r) => column(r, mapping.date)).filter(Boolean);
  const readable = (format: DateFormat) => dates.filter((d) => parseDate(d, format)).length;
  // Day-first wins ties, because most statements outside the US use it.
  mapping.dateFormat = (["dmy", "ymd", "mdy"] as const).reduce((best, f) => (readable(f) > readable(best) ? f : best));

  const amounts = rows.flatMap((r) => [mapping.amount, mapping.debit, mapping.credit].map((i) => column(r, i)));
  if (amounts.some((a) => /,\d{1,2}\D*$/.test(a)) && !amounts.some((a) => /\.\d{1,2}\D*$/.test(a))) {
    mapping.decimals = "comma";
  }
  // Most rows on a statement are spending, so the more common sign is the spending one.
  const filled = amounts.filter((a) => /[1-9]/.test(a));
  if (mapping.amount >= 0 && filled.filter(isNegative).length * 2 < filled.length) mapping.spendingSign = "positive";
  return mapping;
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

export function parseDate(value: string, format: DateFormat): string | null {
  const parts = value.trim().replace(/[T ]\d{1,2}:\d{2}.*$/, "").split(/[\s/.,-]+/).filter(Boolean);
  if (parts.length !== 3) return null;
  let [year, month, day] = parts;
  const named = parts.findIndex((p) => MONTHS.includes(p.slice(0, 3).toLowerCase()));
  if (named >= 0) {
    month = String(MONTHS.indexOf(parts[named].slice(0, 3).toLowerCase()) + 1);
    const [x, y] = parts.filter((_, i) => i !== named);
    [year, day] = x.length === 4 ? [x, y] : [y, x];
  } else if (format === "dmy") [day, month, year] = parts;
  else if (format === "mdy") [month, day, year] = parts;
  if (![year, month, day].every((p) => /^\d+$/.test(p))) return null;
  const iso = `${year.length === 2 ? `20${year}` : year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  return isIsoDate(iso) ? iso : null;
}

function isNegative(text: string): boolean {
  return /^\(.*\)$/.test(text) || /^[^\d]*[-−]/.test(text) || /[-−]$/.test(text) || /\bDR\b/i.test(text);
}

/** Signed minor units from statement text such as "(1,234.50)", "12,00-" or "AED 45.00 DR". */
export function parseStatementAmount(text: string, decimals: DecimalStyle, currency: CurrencyCode): number | null {
  const [group, point] = decimals === "dot" ? [",", "."] : [".", ","];
  const digits = text.replace(/[^\d.,]/g, "").replace(/[.,]$/, "").split(group).join("");
  const minor = parseAmount(digits.replace(point, "."), currency);
  if (minor === null) return null;
  return isNegative(text.trim()) && minor !== 0 ? -minor : minor;
}

export function csvToBatch(table: CsvTable, mapping: CsvMapping, defaultCurrency: CurrencyCode): ImportBatch {
  const batch: ImportBatch = { candidates: [], issues: [] };
  table.rows.forEach((row, index) => {
    const reject = (message: string) => batch.issues.push({ label: `Row ${index + 1}`, message });

    const rawDate = column(row, mapping.date);
    const date = parseDate(rawDate, mapping.dateFormat);
    if (!date) return reject(`"${cleanText(rawDate, 30)}" is not a valid date`);

    const code = column(row, mapping.currency).toUpperCase() || defaultCurrency;
    if (!isCurrencyCode(code)) return reject(`Currency "${cleanText(code, 10)}" is not supported`);

    let signed: number | null;
    if (mapping.amount >= 0) {
      const amount = parseStatementAmount(column(row, mapping.amount), mapping.decimals, code);
      signed = amount !== null && mapping.spendingSign === "negative" ? -amount : amount;
    } else {
      const debit = parseStatementAmount(column(row, mapping.debit), mapping.decimals, code);
      const credit = parseStatementAmount(column(row, mapping.credit), mapping.decimals, code);
      signed = debit ? Math.abs(debit) : credit ? -Math.abs(credit) : null;
    }
    if (!signed) return reject("No readable amount");

    const merchant = cleanText(column(row, mapping.description).replace(/^'(?=[=+\-@])/, ""));
    if (!merchant) return reject("No description");

    batch.candidates.push(
      makeCandidate(
        {
          date,
          merchant,
          amountMinor: Math.abs(signed),
          currency: code,
          kind: signed > 0 ? "expense" : "refund",
          status: "settled",
          source: "csv",
          externalId: cleanText(column(row, mapping.reference), 200) || null,
        },
        index,
      ),
    );
  });
  return batch;
}
