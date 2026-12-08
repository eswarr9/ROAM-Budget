"use client";

import { CalendarCheck, Check, ChevronsUpDown, FileText, Import, LayoutDashboard, PiggyBank, Plus, ReceiptText } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useExpenseDialog } from "@/components/expenses/expense-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useLedger } from "@/hooks/use-ledger";
import { useTrip } from "@/hooks/use-trip";
import { formatRange } from "@/lib/finance/dates";

const SECTIONS = [
  { path: "", label: "Overview", Icon: LayoutDashboard },
  { path: "/expenses", label: "Expenses", Icon: ReceiptText },
  { path: "/budget", label: "Budget", Icon: PiggyBank },
  { path: "/bookings", label: "Bookings", Icon: CalendarCheck },
  { path: "/imports", label: "Import", Icon: Import },
  { path: "/reports", label: "Reports", Icon: FileText },
];

function TripSwitcher() {
  const { snapshot } = useLedger();
  const { trip } = useTrip();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className="h-auto w-full justify-between gap-3 bg-card px-3 py-2 text-left" aria-label={`Switch trip. Current trip: ${trip.name}`}>
          <span className="min-w-0">
            <span className="block truncate font-semibold">{trip.name}</span>
            <span className="block truncate text-xs font-normal text-muted-foreground">
              {formatRange(trip.startDate, trip.endDate)}
            </span>
          </span>
          <ChevronsUpDown className="text-muted-foreground" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64">
        {snapshot.trips.map((t) => (
          <DropdownMenuItem key={t.id} asChild>
            <Link href={`/app/trips/${t.id}`}>
              <Check className={t.id === trip.id ? "" : "invisible"} aria-hidden="true" />
              <span className="truncate">{t.name}</span>
            </Link>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/app">All trips</Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function TripFrame({ children }: { children: React.ReactNode }) {
  const { trip } = useTrip();
  const { openExpense } = useExpenseDialog();
  const pathname = usePathname();
  const base = `/app/trips/${trip.id}`;
  const current = (path: string) => (pathname === base + path ? "page" : undefined);

  return (
    <div className="lg:grid lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-10">
      <aside className="print:hidden lg:sticky lg:top-6 lg:self-start">
        <div className="mb-6 flex gap-2 lg:flex-col">
          <div className="min-w-0 flex-1">
            <TripSwitcher />
          </div>
          <Button className="h-auto min-h-10 max-sm:px-3" onClick={() => openExpense()}>
            <Plus aria-hidden="true" />
            <span className="max-sm:sr-only">Add expense</span>
          </Button>
        </div>
        <nav aria-label="Trip" className="hidden flex-col gap-1 lg:flex">
          {SECTIONS.map(({ path, label, Icon }) => (
            <Link
              key={label}
              href={base + path}
              aria-current={current(path)}
              className="flex items-center gap-3 rounded-lg px-3 py-2 text-muted-foreground hover:bg-muted hover:text-foreground aria-[current=page]:bg-accent aria-[current=page]:font-semibold aria-[current=page]:text-accent-foreground"
            >
              <Icon className="size-4" aria-hidden="true" />
              {label}
            </Link>
          ))}
        </nav>
      </aside>
      <div className="min-w-0 pb-24 lg:pb-0 print:pb-0">{children}</div>
      <nav
        aria-label="Trip sections"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-6 border-t bg-card pb-[env(safe-area-inset-bottom)] lg:hidden print:hidden"
      >
        {SECTIONS.map(({ path, label, Icon }) => (
          <Link
            key={label}
            href={base + path}
            aria-current={current(path)}
            className="flex h-16 flex-col items-center justify-center gap-1 text-[0.6875rem] text-muted-foreground aria-[current=page]:font-semibold aria-[current=page]:text-primary"
          >
            <Icon className="size-5" aria-hidden="true" />
            {label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
