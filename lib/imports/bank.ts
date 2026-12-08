import { z } from "zod";
import { isCurrencyCode } from "@/lib/finance/currency";
import { isIsoDate } from "@/lib/finance/dates";
import { parseAmount } from "@/lib/finance/money";
import { makeCandidate, type ImportBatch } from "./candidate";
import { cleanText } from "./text";

/** Provider-neutral bank record. The sample feed and the live route both produce this. */
export const bankTransactionSchema = z.object({
  id: z.string().min(1).max(200),
  date: z.string().refine(isIsoDate),
  description: z.string().max(1000),
  amount: z.string().max(30),
  currency: z.string().max(10),
  direction: z.enum(["debit", "credit"]),
  pending: z.boolean(),
});
export type BankTransaction = z.infer<typeof bankTransactionSchema>;

export function bankToBatch(records: BankTransaction[], source: "bank" | "bank_sample"): ImportBatch {
  const batch: ImportBatch = { candidates: [], issues: [] };
  records.forEach((record, index) => {
    const merchant = cleanText(record.description);
    const currency = record.currency.toUpperCase();
    const amountMinor = isCurrencyCode(currency) ? parseAmount(record.amount, currency) : null;
    if (!isCurrencyCode(currency) || !merchant || !amountMinor || amountMinor < 0) {
      batch.issues.push({ label: merchant || `Record ${index + 1}`, message: "Amount or currency is not supported" });
      return;
    }
    batch.candidates.push(
      makeCandidate(
        {
          date: record.date,
          merchant,
          amountMinor,
          currency,
          kind: record.direction === "debit" ? "expense" : "refund",
          status: record.pending ? "pending" : "settled",
          source,
          externalId: record.id,
        },
        index,
      ),
    );
  });
  return batch;
}
