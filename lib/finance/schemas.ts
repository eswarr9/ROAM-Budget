import { z } from "zod";
import { CATEGORY_KEYS } from "./categories";
import { CURRENCY_CODES } from "./currency";
import { isIsoDate } from "./dates";
import { isValidRate, MAX_AMOUNT_MINOR } from "./money";

const id = z.uuid();
const isoDate = z.string().refine(isIsoDate, "Enter a valid date");
const timestamp = z.iso.datetime({ offset: true });
const currency = z.enum(CURRENCY_CODES);
const text = (max: number) => z.string().trim().max(max, `Keep this under ${max} characters`);
const requiredText = (max: number) => text(max).min(1, "This field is required");
const positiveMinor = z.int().min(1, "Enter an amount above zero").max(MAX_AMOUNT_MINOR);
const budgetMinor = z.int().min(0).max(MAX_AMOUNT_MINOR);

export const categorySchema = z.enum(CATEGORY_KEYS);
export const paymentMethodSchema = z.enum(["card", "cash", "bank_transfer"]);
export const transactionStatusSchema = z.enum(["settled", "pending"]);
export const transactionKindSchema = z.enum(["expense", "refund"]);
export const sourceSchema = z.enum(["manual", "csv", "gmail_sample", "bank_sample", "gmail", "bank"]);
export const bookingTypeSchema = z.enum(["flight", "stay", "activity", "transport", "other"]);
export const bookingStatusSchema = z.enum(["confirmed", "pending", "cancelled"]);

export const tripSchema = z
  .object({
    id,
    name: requiredText(80),
    destination: requiredText(80),
    startDate: isoDate,
    endDate: isoDate,
    homeCurrency: currency,
    budgetMinor: positiveMinor,
    categoryBudgets: z.partialRecord(categorySchema, budgetMinor),
    notes: text(1000),
    createdAt: timestamp,
  })
  .refine((t) => t.endDate >= t.startDate, {
    path: ["endDate"],
    message: "The trip must end on or after the day it starts",
  });

export const transactionSchema = z.object({
  id,
  tripId: id,
  kind: transactionKindSchema,
  merchant: requiredText(120),
  category: categorySchema,
  amountMinor: positiveMinor,
  currency,
  /** Trip home currency per one unit of `currency`. */
  fxRate: z.string().refine(isValidRate, "Enter a rate above zero, up to 10 decimals"),
  date: isoDate,
  paymentMethod: paymentMethodSchema,
  status: transactionStatusSchema,
  notes: text(1000),
  refundOfId: id.nullable(),
  bookingId: id.nullable(),
  source: sourceSchema,
  externalId: text(200).nullable(),
  createdAt: timestamp,
});

export const bookingSchema = z
  .object({
    id,
    tripId: id,
    type: bookingTypeSchema,
    title: requiredText(120),
    provider: text(120),
    reference: text(60),
    startDate: isoDate,
    endDate: isoDate.nullable(),
    amountMinor: budgetMinor,
    currency,
    status: bookingStatusSchema,
    notes: text(1000),
    createdAt: timestamp,
  })
  .refine((b) => b.endDate === null || b.endDate >= b.startDate, {
    path: ["endDate"],
    message: "The end date must be on or after the start date",
  });

/** A pair of transactions the user confirmed are not duplicates (ids sorted). */
export const dismissedPairSchema = z.object({ tripId: id, a: id, b: id }).refine((p) => p.a < p.b);

export const snapshotSchema = z.object({
  trips: z.array(tripSchema),
  transactions: z.array(transactionSchema),
  bookings: z.array(bookingSchema),
  dismissedPairs: z.array(dismissedPairSchema),
});

export const MAX_IMPORT_ROWS = 2000;

/** Every change to the ledger, local or cloud, is one of these. */
export const mutationSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("trip.save"), trip: tripSchema }),
  z.object({ type: z.literal("trip.delete"), id }),
  z.object({ type: z.literal("transaction.save"), transaction: transactionSchema }),
  z.object({ type: z.literal("transaction.delete"), id }),
  z.object({
    type: z.literal("transactions.import"),
    transactions: z.array(transactionSchema).min(1).max(MAX_IMPORT_ROWS),
  }),
  z.object({ type: z.literal("booking.save"), booking: bookingSchema }),
  z.object({ type: z.literal("booking.delete"), id }),
  z.object({ type: z.literal("duplicate.dismiss"), pair: dismissedPairSchema }),
]);
