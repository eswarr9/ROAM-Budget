import { guessCategory } from "@/lib/finance/categories";
import type { Category, CurrencyCode, PaymentMethod, Source, Transaction, TransactionStatus, Trip } from "@/types";

/** A transaction read from an import source, before the user reviews it. */
export interface Candidate {
  key: string;
  date: string;
  merchant: string;
  amountMinor: number;
  currency: CurrencyCode;
  kind: Transaction["kind"];
  category: Category;
  paymentMethod: PaymentMethod;
  status: TransactionStatus;
  source: Source;
  externalId: string | null;
}

export interface ImportIssue {
  /** What the user would recognise: "Row 7" or an email subject. */
  label: string;
  message: string;
}

export interface ImportBatch {
  candidates: Candidate[];
  issues: ImportIssue[];
}

export function makeCandidate(
  input: Omit<Candidate, "key" | "category" | "paymentMethod">,
  index: number,
): Candidate {
  return {
    ...input,
    key: `${input.source}-${index}`,
    category: guessCategory(input.merchant),
    paymentMethod: "card",
  };
}

export function toTransaction(candidate: Candidate, trip: Trip, rate: string, id: string, now: string): Transaction {
  return {
    id,
    tripId: trip.id,
    kind: candidate.kind,
    merchant: candidate.merchant,
    category: candidate.category,
    amountMinor: candidate.amountMinor,
    currency: candidate.currency,
    fxRate: candidate.currency === trip.homeCurrency ? "1" : rate,
    date: candidate.date,
    paymentMethod: candidate.paymentMethod,
    status: candidate.status,
    notes: "",
    refundOfId: null,
    bookingId: null,
    source: candidate.source,
    externalId: candidate.externalId,
    createdAt: now,
  };
}
