"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { createContext, useContext, useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { CurrencySelect } from "@/components/currency-select";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { useLedger } from "@/hooks/use-ledger";
import { useTrip } from "@/hooks/use-trip";
import { refundableMinor } from "@/lib/finance/calculations";
import { CATEGORIES, CATEGORY_KEYS } from "@/lib/finance/categories";
import { CURRENCY_CODES, indicativeRate, type CurrencyCode } from "@/lib/finance/currency";
import { formatDate, isIsoDate, todayIso } from "@/lib/finance/dates";
import { convertMinor, formatMoney, isValidRate, parseAmount, toDecimal } from "@/lib/finance/money";
import { categorySchema, paymentMethodSchema, transactionKindSchema, transactionStatusSchema } from "@/lib/finance/schemas";
import type { Transaction } from "@/types";

const formSchema = z
  .object({
    kind: transactionKindSchema,
    merchant: z.string().trim().min(1, "Enter who you paid or what it was for").max(120),
    amount: z.string(),
    currency: z.enum(CURRENCY_CODES),
    fxRate: z.string().trim().refine(isValidRate, "Enter a rate above zero, up to 10 decimals"),
    date: z.string().refine(isIsoDate, "Enter a valid date"),
    category: categorySchema,
    paymentMethod: paymentMethodSchema,
    status: transactionStatusSchema,
    refundOfId: z.string(),
    bookingId: z.string(),
    notes: z.string().trim().max(1000),
  })
  .superRefine((v, ctx) => {
    if (!((parseAmount(v.amount, v.currency) ?? 0) > 0)) {
      ctx.addIssue({ code: "custom", path: ["amount"], message: `Enter an amount above zero in ${v.currency}` });
    }
  });
type FormValues = z.infer<typeof formSchema>;

/** A saved transaction to edit, or starting values for a new one. */
export type ExpenseDraft = Transaction | (Partial<Omit<Transaction, "id">> & { id?: undefined });

function ExpenseForm({ draft, onDone }: { draft: ExpenseDraft; onDone: () => void }) {
  const { mutate } = useLedger();
  const { trip, transactions, bookings } = useTrip();
  const home = trip.homeCurrency;
  const initialCurrency = draft.currency ?? home;

  /** The rate last used on this trip, or a fixed approximation the user is asked to check. */
  const suggestRate = (currency: CurrencyCode) =>
    transactions.find((t) => t.currency === currency)?.fxRate ?? indicativeRate(currency, home);

  const { register, handleSubmit, control, setValue, getValues, formState } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      kind: draft.kind ?? "expense",
      merchant: draft.merchant ?? "",
      amount: draft.amountMinor ? toDecimal(draft.amountMinor, initialCurrency) : "",
      currency: initialCurrency,
      fxRate: draft.fxRate ?? suggestRate(initialCurrency),
      date: draft.date ?? todayIso(),
      category: draft.category ?? "food",
      paymentMethod: draft.paymentMethod ?? "card",
      status: draft.status ?? "settled",
      refundOfId: draft.refundOfId ?? "",
      bookingId: draft.bookingId ?? "",
      notes: draft.notes ?? "",
    },
  });
  const { errors, isSubmitting } = formState;
  const [kind, amount, currency, fxRate, refundOfId] = useWatch({
    control,
    name: ["kind", "amount", "currency", "fxRate", "refundOfId"],
  });

  const amountMinor = parseAmount(amount, currency);
  const converted =
    currency !== home && amountMinor && amountMinor > 0 && isValidRate(fxRate)
      ? formatMoney(convertMinor(amountMinor, currency, home, fxRate), home)
      : null;
  const refundable = transactions.filter(
    (t) => t.kind === "expense" && (t.id === draft.refundOfId || refundableMinor(t, transactions, draft.id) > 0),
  );

  const linkRefund = (id: string) => {
    const original = transactions.find((t) => t.id === id);
    if (!original) return;
    setValue("currency", original.currency);
    setValue("fxRate", original.fxRate);
    setValue("category", original.category);
    setValue("paymentMethod", original.paymentMethod);
    if (!getValues("merchant")) setValue("merchant", original.merchant);
    if (!getValues("amount")) {
      setValue("amount", toDecimal(refundableMinor(original, transactions, draft.id), original.currency));
    }
  };

  const submit = handleSubmit(async ({ amount: text, ...values }) => {
    const transaction: Transaction = {
      ...values,
      id: draft.id ?? crypto.randomUUID(),
      tripId: trip.id,
      amountMinor: parseAmount(text, values.currency)!,
      fxRate: values.currency === home ? "1" : values.fxRate,
      refundOfId: values.kind === "refund" && values.refundOfId ? values.refundOfId : null,
      bookingId: values.bookingId || null,
      source: draft.source ?? "manual",
      externalId: draft.externalId ?? null,
      createdAt: draft.createdAt ?? new Date().toISOString(),
    };
    const noun = values.kind === "refund" ? "Refund" : "Expense";
    if (await mutate({ type: "transaction.save", transaction }, `${noun} ${draft.id ? "updated" : "added"}`)) onDone();
  });

  return (
    <form onSubmit={submit} noValidate className="grid grid-cols-2 gap-4">
      <fieldset className="col-span-2">
        <legend className="sr-only">Type</legend>
        <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
          {(["expense", "refund"] as const).map((value) => (
            <label
              key={value}
              className="flex h-9 cursor-pointer items-center justify-center rounded-md font-medium text-muted-foreground has-checked:bg-card has-checked:text-foreground has-checked:shadow-xs has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
            >
              <input type="radio" value={value} className="sr-only" {...register("kind")} />
              {value === "expense" ? "Expense" : "Refund"}
            </label>
          ))}
        </div>
      </fieldset>
      {kind === "refund" && (
        <FormField
          label="Refund of"
          className="col-span-2"
          hint="Linking a refund takes it off the original expense's category."
        >
          {(c) => (
            <NativeSelect {...c} {...register("refundOfId", { onChange: (e) => linkRefund(e.target.value) })}>
              <NativeSelectOption value="">Not linked to an expense</NativeSelectOption>
              {refundable.map((t) => (
                <NativeSelectOption key={t.id} value={t.id}>
                  {t.merchant} · {formatMoney(t.amountMinor, t.currency)} · {formatDate(t.date)}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
        </FormField>
      )}
      <FormField label="Paid to" error={errors.merchant?.message} className="col-span-2">
        {(c) => <Input {...c} {...register("merchant")} autoComplete="off" placeholder="Rim Nam Kitchen" />}
      </FormField>
      <FormField label="Amount" error={errors.amount?.message}>
        {(c) => <Input {...c} {...register("amount")} inputMode="decimal" autoComplete="off" placeholder="0.00" />}
      </FormField>
      <FormField label="Currency" error={errors.currency?.message}>
        {(c) => (
          <CurrencySelect
            {...c}
            {...register("currency", {
              onChange: (e) => setValue("fxRate", suggestRate(e.target.value as CurrencyCode), { shouldValidate: true }),
            })}
          />
        )}
      </FormField>
      {currency !== home && (
        <FormField
          label={`${home} per 1 ${currency}`}
          error={errors.fxRate?.message}
          className="col-span-2"
          hint={
            <>
              {converted && <strong className="font-semibold text-foreground">= {converted}. </strong>}
              Not a live rate. Change it to match your card statement or cash exchange.
            </>
          }
        >
          {(c) => <Input {...c} {...register("fxRate")} inputMode="decimal" autoComplete="off" />}
        </FormField>
      )}
      <FormField label="Date" error={errors.date?.message}>
        {(c) => <Input {...c} {...register("date")} type="date" />}
      </FormField>
      <FormField label="Category" hint={kind === "refund" && refundOfId ? "Follows the original." : undefined}>
        {(c) => (
          <NativeSelect {...c} {...register("category")}>
            {CATEGORY_KEYS.map((key) => (
              <NativeSelectOption key={key} value={key}>
                {CATEGORIES[key]}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        )}
      </FormField>
      <FormField label="Paid with">
        {(c) => (
          <NativeSelect {...c} {...register("paymentMethod")}>
            <NativeSelectOption value="card">Card</NativeSelectOption>
            <NativeSelectOption value="cash">Cash</NativeSelectOption>
            <NativeSelectOption value="bank_transfer">Bank transfer</NativeSelectOption>
          </NativeSelect>
        )}
      </FormField>
      <FormField label="Status">
        {(c) => (
          <NativeSelect {...c} {...register("status")}>
            <NativeSelectOption value="settled">{kind === "refund" ? "Received" : "Paid"}</NativeSelectOption>
            <NativeSelectOption value="pending">Pending</NativeSelectOption>
          </NativeSelect>
        )}
      </FormField>
      {bookings.length > 0 && (
        <FormField label="Booking (optional)" className="col-span-2">
          {(c) => (
            <NativeSelect {...c} {...register("bookingId")}>
              <NativeSelectOption value="">No booking</NativeSelectOption>
              {bookings.map((b) => (
                <NativeSelectOption key={b.id} value={b.id}>
                  {b.title}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
        </FormField>
      )}
      <FormField label="Notes (optional)" error={errors.notes?.message} className="col-span-2">
        {(c) => <Textarea {...c} {...register("notes")} rows={2} />}
      </FormField>
      <div className="col-span-2 flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {draft.id ? "Save changes" : kind === "refund" ? "Add refund" : "Add expense"}
        </Button>
      </div>
    </form>
  );
}

const ExpenseDialogContext = createContext<{ openExpense: (draft?: ExpenseDraft) => void } | null>(null);

/** One expense dialog per trip, opened from the frame, the expense list or a booking. */
export function ExpenseDialogProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<ExpenseDraft>({});
  const value = useMemo(
    () => ({
      openExpense: (next: ExpenseDraft = {}) => {
        setDraft(next);
        setOpen(true);
      },
    }),
    [],
  );
  const noun = draft.kind === "refund" ? "refund" : "expense";
  return (
    <ExpenseDialogContext.Provider value={value}>
      {children}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto p-6 sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-xl font-semibold">{draft.id ? `Edit ${noun}` : `Add ${noun}`}</DialogTitle>
            <DialogDescription>Pending items stay out of your spent total until you mark them paid.</DialogDescription>
          </DialogHeader>
          <ExpenseForm draft={draft} onDone={() => setOpen(false)} />
        </DialogContent>
      </Dialog>
    </ExpenseDialogContext.Provider>
  );
}

export function useExpenseDialog() {
  const value = useContext(ExpenseDialogContext);
  if (!value) throw new Error("useExpenseDialog must be used inside ExpenseDialogProvider");
  return value;
}
