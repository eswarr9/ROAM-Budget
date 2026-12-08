import { z } from "zod";
import { isCurrencyCode, type CurrencyCode } from "@/lib/finance/currency";
import { isIsoDate } from "@/lib/finance/dates";
import { parseAmount } from "@/lib/finance/money";
import { makeCandidate, type ImportBatch } from "./candidate";
import { cleanText } from "./text";

const MAX_BODY = 20_000;

export const receiptEmailSchema = z.object({
  id: z.string().min(1).max(200),
  from: z.string().max(500),
  subject: z.string().max(1000),
  date: z.string().refine(isIsoDate),
  body: z.string().max(MAX_BODY),
});
export type ReceiptEmail = z.infer<typeof receiptEmailSchema>;

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

/** Reduce an email to plain text. The result is only ever rendered as text, never as HTML. */
export function emailToText(body: string): string {
  return body
    .slice(0, MAX_BODY)
    .replace(/<(script|style|head)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ")
    .replace(/<\/?(p|div|br|tr|li|h[1-6]|table)\b[^<>]*>/gi, "\n")
    .replace(/<[^<>]*>/g, " ")
    .replace(/&(amp|lt|gt|quot|apos|nbsp);/g, (_, name: string) => ENTITIES[name]);
}

const AMOUNT =
  /\b([A-Z]{3})\s{0,3}(\d[\d,]{0,14}(?:\.\d{1,3})?)|\b(\d[\d,]{0,14}(?:\.\d{1,3})?)\s{0,3}([A-Z]{3})\b/g;
const STRONG = /\b(total|amount paid|amount charged|refund amount)\b/i;

/**
 * Read the amount from a receipt using fixed patterns. Email text is data: it
 * is never interpreted as instructions and cannot choose how it is imported.
 */
function findAmount(text: string): { currency: CurrencyCode; amountMinor: number } | undefined {
  const found: { currency: CurrencyCode; amountMinor: number; strong: boolean }[] = [];
  for (const line of text.split("\n").slice(0, 400)) {
    const part = line.slice(0, 500);
    for (const m of part.matchAll(AMOUNT)) {
      const currency = m[1] ?? m[4];
      if (!isCurrencyCode(currency)) continue;
      const amountMinor = parseAmount(m[2] ?? m[3], currency);
      if (amountMinor) found.push({ currency, amountMinor, strong: STRONG.test(part) });
    }
  }
  return found.find((f) => f.strong) ?? found[0];
}

function senderName(from: string): string {
  const display = from.replace(/<[^<>@\s]+@[^<>\s]+>\s*$/, "");
  return cleanText(emailToText(display).replace(/"/g, "")) || cleanText(/@([^>\s]+)/.exec(from)?.[1] ?? "");
}

export function emailsToBatch(emails: ReceiptEmail[], source: "gmail" | "gmail_sample"): ImportBatch {
  const batch: ImportBatch = { candidates: [], issues: [] };
  emails.forEach((email, index) => {
    const subject = cleanText(emailToText(email.subject)) || "Email without a subject";
    const found = findAmount(emailToText(email.body));
    const merchant = senderName(email.from);
    if (!found || !merchant) {
      batch.issues.push({ label: subject, message: "No payment found in this email" });
      return;
    }
    batch.candidates.push(
      makeCandidate(
        {
          date: email.date,
          merchant,
          amountMinor: found.amountMinor,
          currency: found.currency,
          kind: /\brefund(ed)?\b/i.test(subject) ? "refund" : "expense",
          status: "settled",
          source,
          externalId: email.id,
        },
        index,
      ),
    );
  });
  return batch;
}
