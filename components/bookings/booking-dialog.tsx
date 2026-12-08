"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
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
import { CURRENCY_CODES } from "@/lib/finance/currency";
import { isIsoDate } from "@/lib/finance/dates";
import { parseAmount, toDecimal } from "@/lib/finance/money";
import { bookingStatusSchema, bookingTypeSchema } from "@/lib/finance/schemas";
import type { Booking, BookingType } from "@/types";

export const BOOKING_TYPES: Record<BookingType, string> = {
  flight: "Flight",
  stay: "Stay",
  activity: "Activity",
  transport: "Transport",
  other: "Other",
};

const formSchema = z
  .object({
    type: bookingTypeSchema,
    title: z.string().trim().min(1, "Name this booking").max(120),
    provider: z.string().trim().max(120),
    reference: z.string().trim().max(60),
    startDate: z.string().refine(isIsoDate, "Enter a valid date"),
    endDate: z.string().refine((v) => v === "" || isIsoDate(v), "Enter a valid date"),
    amount: z.string(),
    currency: z.enum(CURRENCY_CODES),
    status: bookingStatusSchema,
    notes: z.string().trim().max(1000),
  })
  .superRefine((v, ctx) => {
    if (v.endDate && v.endDate < v.startDate) {
      ctx.addIssue({ code: "custom", path: ["endDate"], message: "This must be on or after the start date" });
    }
    if (!((parseAmount(v.amount || "0", v.currency) ?? -1) >= 0)) {
      ctx.addIssue({ code: "custom", path: ["amount"], message: `Enter an amount in ${v.currency}` });
    }
  });
type FormValues = z.infer<typeof formSchema>;

function BookingForm({ booking, onDone }: { booking: Booking | null; onDone: () => void }) {
  const { mutate } = useLedger();
  const { trip } = useTrip();
  const { register, handleSubmit, formState } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: booking
      ? { ...booking, endDate: booking.endDate ?? "", amount: toDecimal(booking.amountMinor, booking.currency) }
      : {
          type: "stay", title: "", provider: "", reference: "", startDate: trip.startDate, endDate: "", amount: "",
          currency: trip.homeCurrency, status: "confirmed", notes: "",
        },
  });
  const { errors, isSubmitting } = formState;

  const submit = handleSubmit(async ({ amount, endDate, ...values }) => {
    const next: Booking = {
      ...values,
      id: booking?.id ?? crypto.randomUUID(),
      tripId: trip.id,
      endDate: endDate || null,
      amountMinor: parseAmount(amount || "0", values.currency)!,
      createdAt: booking?.createdAt ?? new Date().toISOString(),
    };
    if (await mutate({ type: "booking.save", booking: next }, booking ? "Booking updated" : "Booking added")) onDone();
  });

  return (
    <form onSubmit={submit} noValidate className="grid grid-cols-2 gap-4">
      <FormField label="Booking" error={errors.title?.message} className="col-span-2">
        {(c) => <Input {...c} {...register("title")} placeholder="Baan Chao Phraya Hotel" autoComplete="off" />}
      </FormField>
      <FormField label="Type">
        {(c) => (
          <NativeSelect {...c} {...register("type")}>
            {Object.entries(BOOKING_TYPES).map(([key, label]) => (
              <NativeSelectOption key={key} value={key}>{label}</NativeSelectOption>
            ))}
          </NativeSelect>
        )}
      </FormField>
      <FormField label="Status">
        {(c) => (
          <NativeSelect {...c} {...register("status")}>
            <NativeSelectOption value="confirmed">Confirmed</NativeSelectOption>
            <NativeSelectOption value="pending">Awaiting confirmation</NativeSelectOption>
            <NativeSelectOption value="cancelled">Cancelled</NativeSelectOption>
          </NativeSelect>
        )}
      </FormField>
      <FormField label="Starts" error={errors.startDate?.message}>
        {(c) => <Input {...c} {...register("startDate")} type="date" />}
      </FormField>
      <FormField label="Ends (optional)" error={errors.endDate?.message}>
        {(c) => <Input {...c} {...register("endDate")} type="date" />}
      </FormField>
      <FormField label="Total price" error={errors.amount?.message}>
        {(c) => <Input {...c} {...register("amount")} inputMode="decimal" placeholder="0.00" autoComplete="off" />}
      </FormField>
      <FormField label="Currency">{(c) => <CurrencySelect {...c} {...register("currency")} />}</FormField>
      <FormField label="Booked with (optional)" error={errors.provider?.message}>
        {(c) => <Input {...c} {...register("provider")} autoComplete="off" />}
      </FormField>
      <FormField label="Reference (optional)" error={errors.reference?.message}>
        {(c) => <Input {...c} {...register("reference")} autoComplete="off" />}
      </FormField>
      <FormField label="Notes (optional)" error={errors.notes?.message} className="col-span-2">
        {(c) => <Textarea {...c} {...register("notes")} rows={2} />}
      </FormField>
      <div className="col-span-2 flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {booking ? "Save booking" : "Add booking"}
        </Button>
      </div>
    </form>
  );
}

export function BookingDialog({ open, booking, onClose }: { open: boolean; booking: Booking | null; onClose: () => void }) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto p-6 sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold">{booking ? "Edit booking" : "Add booking"}</DialogTitle>
          <DialogDescription>A booking does not count as spent until you record a payment for it.</DialogDescription>
        </DialogHeader>
        <BookingForm booking={booking} onDone={onClose} />
      </DialogContent>
    </Dialog>
  );
}
