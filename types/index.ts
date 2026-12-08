import type { z } from "zod";
import type {
  bookingSchema, bookingStatusSchema, bookingTypeSchema, dismissedPairSchema, mutationSchema,
  paymentMethodSchema, snapshotSchema, sourceSchema, transactionSchema, transactionStatusSchema, tripSchema,
} from "@/lib/finance/schemas";

export type { Category } from "@/lib/finance/categories";
export type { CurrencyCode } from "@/lib/finance/currency";
export type Trip = z.infer<typeof tripSchema>;
export type Transaction = z.infer<typeof transactionSchema>;
export type TransactionStatus = z.infer<typeof transactionStatusSchema>;
export type PaymentMethod = z.infer<typeof paymentMethodSchema>;
export type Source = z.infer<typeof sourceSchema>;
export type Booking = z.infer<typeof bookingSchema>;
export type BookingType = z.infer<typeof bookingTypeSchema>;
export type BookingStatus = z.infer<typeof bookingStatusSchema>;
export type DismissedPair = z.infer<typeof dismissedPairSchema>;
export type Snapshot = z.infer<typeof snapshotSchema>;
export type Mutation = z.infer<typeof mutationSchema>;
export type StorageMode = "demo" | "cloud";
