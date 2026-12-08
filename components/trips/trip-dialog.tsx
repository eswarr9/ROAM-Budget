"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { CurrencySelect } from "@/components/currency-select";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useLedger } from "@/hooks/use-ledger";
import { CURRENCY_CODES } from "@/lib/finance/currency";
import { addDays, isIsoDate, todayIso } from "@/lib/finance/dates";
import { parseAmount, toDecimal } from "@/lib/finance/money";
import type { Trip } from "@/types";

const formSchema = z
  .object({
    name: z.string().trim().min(1, "Give the trip a name").max(80),
    destination: z.string().trim().min(1, "Where are you going?").max(80),
    startDate: z.string().refine(isIsoDate, "Enter a valid date"),
    endDate: z.string().refine(isIsoDate, "Enter a valid date"),
    homeCurrency: z.enum(CURRENCY_CODES),
    budget: z.string(),
    notes: z.string().trim().max(1000),
  })
  .superRefine((v, ctx) => {
    if (v.endDate < v.startDate) {
      ctx.addIssue({ code: "custom", path: ["endDate"], message: "The trip must end on or after the day it starts" });
    }
    if (!((parseAmount(v.budget, v.homeCurrency) ?? 0) > 0)) {
      ctx.addIssue({ code: "custom", path: ["budget"], message: "Enter an amount above zero, such as 5000" });
    }
  });
type FormValues = z.infer<typeof formSchema>;

function TripForm({ trip, onDone }: { trip: Trip | null; onDone: (id: string | null) => void }) {
  const { snapshot, mutate } = useLedger();
  const currencyLocked = trip !== null && snapshot.transactions.some((t) => t.tripId === trip.id);
  const start = addDays(todayIso(), 30);
  const { register, handleSubmit, control, formState } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: trip
      ? { ...trip, budget: toDecimal(trip.budgetMinor, trip.homeCurrency) }
      : { name: "", destination: "", startDate: start, endDate: addDays(start, 7), homeCurrency: "AED", budget: "", notes: "" },
  });
  const homeCurrency = useWatch({ control, name: "homeCurrency" });
  const { errors, isSubmitting } = formState;

  const submit = handleSubmit(async ({ budget, ...values }) => {
    const changedCurrency = trip && trip.homeCurrency !== values.homeCurrency;
    const next: Trip = {
      ...values,
      id: trip?.id ?? crypto.randomUUID(),
      budgetMinor: parseAmount(budget, values.homeCurrency)!,
      categoryBudgets: trip && !changedCurrency ? trip.categoryBudgets : {},
      createdAt: trip?.createdAt ?? new Date().toISOString(),
    };
    if (await mutate({ type: "trip.save", trip: next }, trip ? "Trip updated" : "Trip created")) {
      onDone(trip ? null : next.id);
    }
  });

  return (
    <form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
      <FormField label="Trip name" error={errors.name?.message} className="sm:col-span-2">
        {(c) => <Input {...c} {...register("name")} placeholder="Summer in Thailand" autoComplete="off" />}
      </FormField>
      <FormField label="Destination" error={errors.destination?.message} className="sm:col-span-2">
        {(c) => <Input {...c} {...register("destination")} placeholder="Bangkok, Thailand" autoComplete="off" />}
      </FormField>
      <FormField label="First day" error={errors.startDate?.message}>
        {(c) => <Input {...c} {...register("startDate")} type="date" />}
      </FormField>
      <FormField label="Last day" error={errors.endDate?.message}>
        {(c) => <Input {...c} {...register("endDate")} type="date" />}
      </FormField>
      <FormField label={`Total budget (${homeCurrency})`} error={errors.budget?.message}>
        {(c) => <Input {...c} {...register("budget")} inputMode="decimal" placeholder="5000" autoComplete="off" />}
      </FormField>
      <FormField
        label="Home currency"
        hint={currencyLocked ? "Fixed, because this trip has transactions." : undefined}
        error={errors.homeCurrency?.message}
      >
        {/* A disabled select would drop its value from the form, so the locked state shows plain text. */}
        {(c) =>
          currencyLocked ? <Input id={c.id} aria-describedby={c["aria-describedby"]} value={homeCurrency} readOnly /> : <CurrencySelect {...c} {...register("homeCurrency")} />
        }
      </FormField>
      <FormField label="Notes (optional)" error={errors.notes?.message} className="sm:col-span-2">
        {(c) => <Textarea {...c} {...register("notes")} rows={2} />}
      </FormField>
      <div className="flex justify-end gap-2 sm:col-span-2">
        <Button type="button" variant="outline" onClick={() => onDone(null)}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {trip ? "Save trip" : "Create trip"}
        </Button>
      </div>
    </form>
  );
}

export function TripDialog({
  open,
  trip,
  onClose,
}: {
  open: boolean;
  trip: Trip | null;
  /** Receives the id of a newly created trip. */
  onClose: (createdId: string | null) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose(null)}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto p-6 sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold">{trip ? "Edit trip" : "New trip"}</DialogTitle>
          <DialogDescription>Totals are shown in the trip&apos;s home currency.</DialogDescription>
        </DialogHeader>
        <TripForm key={trip?.id ?? "new"} trip={trip} onDone={onClose} />
      </DialogContent>
    </Dialog>
  );
}
