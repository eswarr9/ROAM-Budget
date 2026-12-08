import Papa from "papaparse";
import type { Snapshot, Transaction, Trip } from "@/types";
import { phaseOf, signedHomeAmount } from "./calculations";
import { CATEGORIES } from "./categories";
import { toDecimal } from "./money";

/** Stop spreadsheet apps from running a text cell as a formula. */
export function safeCell(value: string): string {
  return /^\s*[=+\-@＝＋－＠]/.test(value) || /^[\t\r\n]/.test(value) ? `'${value}` : value;
}

/** `all` supplies the originals that linked refunds take their phase from. */
export function transactionsToCsv(trip: Trip, transactions: Transaction[], all = transactions): string {
  const byId = new Map(all.map((t) => [t.id, t]));
  const data = [...transactions]
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt))
    .map((tx) => {
      const origin = (tx.refundOfId && byId.get(tx.refundOfId)) || tx;
      return {
        Date: tx.date,
        Description: safeCell(tx.merchant),
        Type: tx.kind,
        Status: tx.status,
        Category: CATEGORIES[origin.category],
        Phase: phaseOf(origin.date, trip),
        "Payment method": tx.paymentMethod.replace("_", " "),
        Amount: toDecimal(tx.kind === "refund" ? -tx.amountMinor : tx.amountMinor, tx.currency),
        Currency: tx.currency,
        Rate: tx.fxRate,
        [`Amount (${trip.homeCurrency})`]: toDecimal(signedHomeAmount(tx, trip), trip.homeCurrency),
        Source: tx.source,
        Reference: safeCell(tx.externalId ?? ""),
        Notes: safeCell(tx.notes),
      };
    });
  return Papa.unparse(data, { newline: "\r\n" });
}

export function backupJson(snapshot: Snapshot): string {
  return JSON.stringify({ app: "roam-budget", exportedAt: new Date().toISOString(), data: snapshot }, null, 2);
}

export function fileSlug(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "trip";
}
