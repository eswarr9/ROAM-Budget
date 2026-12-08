"use client";

import { Banknote, CreditCard, Landmark, MoreHorizontal, Pencil, Search, Trash2, Undo2 } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useLedger } from "@/hooks/use-ledger";
import { useTrip } from "@/hooks/use-trip";
import { refundableMinor, signedHomeAmount } from "@/lib/finance/calculations";
import { CATEGORIES, CATEGORY_KEYS } from "@/lib/finance/categories";
import { formatDate } from "@/lib/finance/dates";
import { formatMoney } from "@/lib/finance/money";
import { categorySchema } from "@/lib/finance/schemas";
import type { Transaction } from "@/types";
import { useExpenseDialog } from "./expense-dialog";

const METHODS = {
  card: { label: "Card", Icon: CreditCard },
  cash: { label: "Cash", Icon: Banknote },
  bank_transfer: { label: "Bank transfer", Icon: Landmark },
} as const;

type TypeFilter = "all" | "expense" | "refund" | "pending";

export function ExpensesPage() {
  const { mutate } = useLedger();
  const { trip, transactions } = useTrip();
  const { openExpense } = useExpenseDialog();
  const params = useSearchParams();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string>(() => categorySchema.safeParse(params.get("category")).data ?? "all");
  const [type, setType] = useState<TypeFilter>("all");
  const [method, setMethod] = useState("all");
  const [deleting, setDeleting] = useState<Transaction | null>(null);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const byId = new Map(transactions.map((t) => [t.id, t]));
    return transactions.filter((tx) => {
      // A linked refund counts towards the original's category, here as in the totals.
      const origin = (tx.refundOfId && byId.get(tx.refundOfId)) || tx;
      return (
        (!needle || `${tx.merchant} ${tx.notes}`.toLowerCase().includes(needle)) &&
        (category === "all" || origin.category === category) &&
        (type === "all" || (type === "pending" ? tx.status === "pending" : tx.kind === type)) &&
        (method === "all" || tx.paymentMethod === method)
      );
    });
  }, [transactions, query, category, type, method]);

  const settled = visible.filter((t) => t.status === "settled").reduce((sum, t) => sum + signedHomeAmount(t, trip), 0);
  const linkedRefunds = deleting ? transactions.filter((t) => t.refundOfId === deleting.id).length : 0;
  const filtered = visible.length !== transactions.length;

  return (
    <>
      <PageHeader title="Expenses" />
      <div className="mb-5 grid grid-cols-2 gap-2 md:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))]">
        <div className="relative max-md:col-span-2">
          <Search className="pointer-events-none absolute top-3 left-3 size-4 text-muted-foreground" aria-hidden="true" />
          <Input type="search" aria-label="Search expenses" placeholder="Search" className="pl-9" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <NativeSelect aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)} className="max-md:col-span-2">
          <NativeSelectOption value="all">All categories</NativeSelectOption>
          {CATEGORY_KEYS.map((key) => (
            <NativeSelectOption key={key} value={key}>{CATEGORIES[key]}</NativeSelectOption>
          ))}
        </NativeSelect>
        <NativeSelect aria-label="Type" value={type} onChange={(e) => setType(e.target.value as TypeFilter)}>
          <NativeSelectOption value="all">All types</NativeSelectOption>
          <NativeSelectOption value="expense">Expenses</NativeSelectOption>
          <NativeSelectOption value="refund">Refunds</NativeSelectOption>
          <NativeSelectOption value="pending">Pending</NativeSelectOption>
        </NativeSelect>
        <NativeSelect aria-label="Paid with" value={method} onChange={(e) => setMethod(e.target.value)}>
          <NativeSelectOption value="all">Cash and card</NativeSelectOption>
          {Object.entries(METHODS).map(([key, { label }]) => (
            <NativeSelectOption key={key} value={key}>{label}</NativeSelectOption>
          ))}
        </NativeSelect>
      </div>

      {transactions.length === 0 ? (
        <EmptyState title="No expenses yet" description="Add the first thing you paid for, even if the trip is months away.">
          <Button onClick={() => openExpense()}>Add expense</Button>
        </EmptyState>
      ) : visible.length === 0 ? (
        <EmptyState title="Nothing matches" description="No expense fits this search and these filters.">
          <Button
            variant="outline"
            onClick={() => {
              setQuery("");
              setCategory("all");
              setType("all");
              setMethod("all");
            }}
          >
            Clear filters
          </Button>
        </EmptyState>
      ) : (
        <>
          <p className="mb-3 text-muted-foreground" aria-live="polite">
            {visible.length} {visible.length === 1 ? "entry" : "entries"}, {formatMoney(settled, trip.homeCurrency)} settled
            {filtered && " in this view"}
          </p>
          <ul className="divide-y rounded-xl border bg-card" data-testid="expense-list">
            {visible.map((tx) => {
              const { label, Icon } = METHODS[tx.paymentMethod];
              const home = formatMoney(signedHomeAmount(tx, trip), trip.homeCurrency);
              return (
                <li key={tx.id} className="flex items-center gap-3 py-3 pr-2 pl-4 sm:gap-4 sm:pl-5">
                  <Icon className="size-5 shrink-0 text-muted-foreground max-sm:hidden" role="img" aria-label={label} />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium wrap-anywhere">{tx.merchant}</p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
                      <span>{formatDate(tx.date)}</span>
                      <span>{CATEGORIES[tx.category]}</span>
                      <span className="sm:hidden">{label}</span>
                      {tx.kind === "refund" && <Badge variant="secondary">Refund</Badge>}
                      {tx.status === "pending" && <Badge variant="outline" className="border-warning text-warning">Pending</Badge>}
                      {tx.source !== "manual" && (
                        <Badge variant="outline">{tx.source.endsWith("_sample") ? "Sample import" : "Imported"}</Badge>
                      )}
                    </div>
                  </div>
                  <div className="text-right whitespace-nowrap tabular-nums">
                    <p className={tx.status === "pending" ? "text-muted-foreground" : "font-medium"}>{home}</p>
                    {tx.currency !== trip.homeCurrency && (
                      <p className="text-sm text-muted-foreground">{formatMoney(tx.amountMinor, tx.currency)}</p>
                    )}
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" aria-label={`Options for ${tx.merchant}`}>
                        <MoreHorizontal />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-44">
                      <DropdownMenuItem onSelect={() => openExpense(tx)}>
                        <Pencil aria-hidden="true" /> Edit
                      </DropdownMenuItem>
                      {tx.kind === "expense" && refundableMinor(tx, transactions) > 0 && (
                        <DropdownMenuItem
                          onSelect={() =>
                            openExpense({
                              kind: "refund", refundOfId: tx.id, merchant: tx.merchant, currency: tx.currency, fxRate: tx.fxRate,
                              category: tx.category, paymentMethod: tx.paymentMethod, bookingId: tx.bookingId,
                              amountMinor: refundableMinor(tx, transactions),
                            })
                          }
                        >
                          <Undo2 aria-hidden="true" /> Record refund
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(tx)}>
                        <Trash2 aria-hidden="true" /> Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </li>
              );
            })}
          </ul>
        </>
      )}

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={`Delete ${deleting?.merchant ?? "this entry"}?`}
        description={
          linkedRefunds > 0
            ? `${linkedRefunds === 1 ? "The refund" : `The ${linkedRefunds} refunds`} linked to it will be deleted too. This cannot be undone.`
            : "This cannot be undone."
        }
        action="Delete"
        onConfirm={() => deleting && void mutate({ type: "transaction.delete", id: deleting.id }, "Deleted")}
      />
    </>
  );
}
