"use client";

import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { useLedger } from "@/hooks/use-ledger";

/** Holds pages back until the ledger has loaded, so none of them has to handle a half-loaded state. */
export function LedgerGate({ children }: { children: React.ReactNode }) {
  const { status, mode, reload } = useLedger();
  if (status === "ready") return children;
  if (status === "error") {
    return (
      <EmptyState
        title="Your trips could not be loaded"
        description={
          mode === "cloud"
            ? "The server did not respond as expected. Nothing has been changed or lost."
            : "This browser is blocking local storage, which demo mode needs. Allow site data for this page, then try again."
        }
      >
        <Button onClick={reload}>Try again</Button>
      </EmptyState>
    );
  }
  return (
    <div role="status" className="space-y-4">
      <span className="sr-only">Loading your trips</span>
      <div className="h-10 w-64 animate-pulse rounded-lg bg-muted" />
      <div className="h-56 animate-pulse rounded-xl bg-muted" />
      <div className="h-56 animate-pulse rounded-xl bg-muted" />
    </div>
  );
}
