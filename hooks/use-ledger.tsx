"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { EMPTY_SNAPSHOT, LedgerError } from "@/lib/finance/ledger";
import { CloudRepository } from "@/lib/repositories/cloud";
import { LocalRepository, STORAGE_KEY } from "@/lib/repositories/local";
import type { LedgerRepository } from "@/lib/repositories/types";
import type { Mutation, Snapshot, StorageMode } from "@/types";

interface LedgerContextValue {
  mode: StorageMode;
  status: "loading" | "ready" | "error";
  snapshot: Snapshot;
  /** Save a change. Shows the result as a toast and resolves to whether it was saved. */
  mutate: (mutation: Mutation, successMessage?: string) => Promise<boolean>;
  /** Demo mode only. */
  resetDemo: () => Promise<boolean>;
  reload: () => void;
}

const LedgerContext = createContext<LedgerContextValue | null>(null);

/** Async so that a browser refusing access to localStorage surfaces as a rejection. */
async function openRepository(mode: StorageMode): Promise<LedgerRepository> {
  return mode === "cloud" ? new CloudRepository() : new LocalRepository(window.localStorage);
}

export function LedgerProvider({ mode, children }: { mode: StorageMode; children: React.ReactNode }) {
  const [status, setStatus] = useState<LedgerContextValue["status"]>("loading");
  const [snapshot, setSnapshot] = useState<Snapshot>(EMPTY_SNAPSHOT);
  const latest = useRef(snapshot);
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  const accept = useCallback((next: Snapshot) => {
    latest.current = next;
    setSnapshot(next);
    setStatus("ready");
  }, []);

  const load = useCallback(
    () =>
      openRepository(mode)
        .then((repository) => repository.load())
        .then(({ snapshot: loaded, notice }) => {
          accept(loaded);
          if (notice) toast.warning(notice, { duration: 10_000 });
        })
        .catch(() => setStatus("error")),
    [mode, accept],
  );

  useEffect(() => {
    void load();
    if (mode !== "demo") return;
    const onStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY || event.key === null) void load();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [load, mode]);

  const run = useCallback(
    (work: () => Promise<Snapshot>, successMessage?: string) => {
      // One change at a time, so each builds on the result of the one before.
      const result = queue.current.then(async () => {
        try {
          accept(await work());
          if (successMessage) toast.success(successMessage);
          return true;
        } catch (error) {
          toast.error(error instanceof LedgerError ? error.message : "That change could not be saved. Try again.");
          return false;
        }
      });
      queue.current = result;
      return result;
    },
    [accept],
  );

  const value = useMemo<LedgerContextValue>(
    () => ({
      mode,
      status,
      snapshot,
      mutate: (mutation, message) =>
        run(async () => (await openRepository(mode)).mutate(latest.current, mutation), message),
      resetDemo: () => run(() => new LocalRepository(window.localStorage).reset(), "Demo data restored"),
      reload: () => {
        setStatus("loading");
        void load();
      },
    }),
    [mode, status, snapshot, run, load],
  );

  return <LedgerContext.Provider value={value}>{children}</LedgerContext.Provider>;
}

export function useLedger(): LedgerContextValue {
  const value = useContext(LedgerContext);
  if (!value) throw new Error("useLedger must be used inside LedgerProvider");
  return value;
}
