import type { BankTransaction } from "@/lib/imports/bank";

/** Fictional feed in the same shape the live bank route returns. Two rows repeat demo-trip records. */
export const SAMPLE_BANK_TRANSACTIONS: BankTransaction[] = [
  { id: "sample-bank-001", date: "2026-07-13", description: "RIM NAM KITCHEN BANGKOK TH", amount: "1200.00", currency: "THB", direction: "debit", pending: false },
  { id: "sample-bank-002", date: "2026-07-16", description: "PHI PHI FERRY PHUKET TH", amount: "900.00", currency: "THB", direction: "debit", pending: false },
  { id: "sample-bank-003", date: "2026-07-16", description: "ISLAND MART PHUKET TH", amount: "185.00", currency: "THB", direction: "debit", pending: false },
  { id: "sample-bank-004", date: "2026-07-18", description: "SIAM DUTY FREE SHOP", amount: "64.50", currency: "AED", direction: "debit", pending: false },
  { id: "sample-bank-005", date: "2026-07-20", description: "FOREIGN TRANSACTION FEE REFUND", amount: "12.00", currency: "AED", direction: "credit", pending: true },
];
