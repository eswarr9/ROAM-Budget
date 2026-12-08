"use client";

import { FileSpreadsheet, Landmark, Mail } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SAMPLE_BANK_TRANSACTIONS } from "@/fixtures/sample-bank";
import { SAMPLE_EMAILS } from "@/fixtures/sample-gmail";
import { useIntegrations, type IntegrationState } from "@/hooks/use-integrations";
import { useTrip } from "@/hooks/use-trip";
import { addDays } from "@/lib/finance/dates";
import { bankToBatch, bankTransactionSchema } from "@/lib/imports/bank";
import type { ImportBatch } from "@/lib/imports/candidate";
import { CsvError, csvToBatch, detectMapping, MAX_CSV_BYTES, parseCsv, type CsvMapping, type CsvTable } from "@/lib/imports/csv";
import { emailsToBatch, receiptEmailSchema } from "@/lib/imports/email";
import { CsvMappingForm } from "./csv-mapping";
import { ImportReview } from "./import-review";
import { SavedDuplicates } from "./saved-duplicates";

type Source =
  | { type: "csv"; label: string; table: CsvTable; mapping: CsvMapping }
  | { type: "batch"; label: string; batch: ImportBatch };

async function fetchLive<T>(url: string, schema: z.ZodType<T>): Promise<T> {
  const response = await fetch(url, { cache: "no-store" });
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const parsed = z.object({ error: z.string() }).safeParse(body);
    throw new Error(parsed.data?.error ?? "That source could not be reached. Try again in a moment.");
  }
  return schema.parse(body);
}

function LiveStatus({ state, name, setup }: { state: IntegrationState; name: string; setup: string }) {
  if (state === "loading") return <p className="text-sm text-muted-foreground">Checking connection…</p>;
  const text = {
    unconfigured: `${name} is not set up on this deployment. ${setup}`,
    signed_out: `Sign in to connect ${name}.`,
    disconnected: `${name} is available but not connected.`,
    connected: `${name} is connected, read only.`,
    error: `The ${name} connection could not be checked.`,
  }[state];
  return <p className="text-sm text-muted-foreground">{text}</p>;
}

/** A plain link: the server answers with a redirect to the provider, which client-side navigation cannot follow. */
function ConnectButton({ provider, children }: { provider: "gmail" | "bank"; children: React.ReactNode }) {
  return (
    <Button asChild>
      <a href={`/api/integrations/${provider}/connect`}>{children}</a>
    </Button>
  );
}

export function ImportsPage() {
  const { trip } = useTrip();
  const integrations = useIntegrations();
  const fileInput = useRef<HTMLInputElement>(null);
  const [source, setSource] = useState<Source | null>(null);
  const [busy, setBusy] = useState(false);

  const openCsv = (text: string, label: string) => {
    try {
      const table = parseCsv(text);
      setSource({ type: "csv", label, table, mapping: detectMapping(table) });
    } catch (error) {
      toast.error(error instanceof CsvError ? error.message : "That file could not be read.");
    }
  };

  const onFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > MAX_CSV_BYTES) toast.error("The file is larger than 2 MB. Export a shorter date range.");
    else openCsv(await file.text(), file.name);
  };

  const attempt = async (work: () => Promise<void>) => {
    setBusy(true);
    try {
      await work();
    } catch (error) {
      toast.error(error instanceof z.ZodError ? "That source sent data in an unexpected format." : (error as Error).message);
    }
    setBusy(false);
  };

  const period = `from=${addDays(trip.startDate, -180)}&to=${addDays(trip.endDate, 30)}`;
  const batch = useMemo(() => {
    if (!source) return null;
    return source.type === "batch" ? source.batch : csvToBatch(source.table, source.mapping, trip.homeCurrency);
  }, [source, trip.homeCurrency]);

  if (source && batch) {
    return (
      <div className="space-y-6">
        <PageHeader title="Import" description={`From ${source.label}`} />
        {source.type === "csv" && (
          <CsvMappingForm table={source.table} mapping={source.mapping} onChange={(mapping) => setSource({ ...source, mapping })} />
        )}
        <ImportReview batch={batch} onDone={() => setSource(null)} />
      </div>
    );
  }

  return (
    <>
      <PageHeader title="Import" description="Bring in what you have already paid. You check every row, and duplicates are flagged before anything is saved." />
      <div className="space-y-5">
        <SavedDuplicates />

        <section className="rounded-xl border bg-card p-5 sm:p-6">
          <div className="flex items-start gap-4">
            <FileSpreadsheet className="mt-1 size-5 shrink-0 text-primary" aria-hidden="true" />
            <div>
              <h2 className="text-lg font-semibold">Bank statement (CSV)</h2>
              <p className="mt-1 max-w-prose text-muted-foreground">
                Most banks can export one. The file is read in your browser and is not uploaded; only the rows you approve are saved.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <input ref={fileInput} type="file" accept=".csv,text/csv" className="sr-only" tabIndex={-1} aria-label="CSV statement file" onChange={onFile} />
                <Button onClick={() => fileInput.current?.click()}>Choose CSV file</Button>
                <Button
                  variant="outline"
                  disabled={busy}
                  onClick={() =>
                    attempt(async () => {
                      const response = await fetch("/sample-statement.csv");
                      if (!response.ok) throw new Error("The sample statement could not be loaded.");
                      openCsv(await response.text(), "the fictional sample statement");
                    })
                  }
                >
                  Try a sample statement
                </Button>
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-xl border bg-card p-5 sm:p-6">
          <div className="flex items-start gap-4">
            <Mail className="mt-1 size-5 shrink-0 text-primary" aria-hidden="true" />
            <div>
              <h2 className="flex flex-wrap items-center gap-2 text-lg font-semibold">
                Gmail receipts <Badge variant="outline">Optional</Badge>
              </h2>
              <p className="mt-1 max-w-prose text-muted-foreground">Finds receipts and refunds by their amount and sender.</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {integrations.gmail === "connected" && (
                  <Button
                    disabled={busy}
                    onClick={() =>
                      attempt(async () => {
                        const emails = await fetchLive(`/api/integrations/gmail/messages?${period}`, z.array(receiptEmailSchema));
                        setSource({ type: "batch", label: "your Gmail", batch: emailsToBatch(emails, "gmail") });
                      })
                    }
                  >
                    Find receipts
                  </Button>
                )}
                {integrations.gmail === "disconnected" && (
                  <ConnectButton provider="gmail">Connect Gmail</ConnectButton>
                )}
                <Button
                  variant="outline"
                  onClick={() => setSource({ type: "batch", label: "five fictional sample emails", batch: emailsToBatch(SAMPLE_EMAILS, "gmail_sample") })}
                >
                  Try sample emails
                </Button>
              </div>
              <div className="mt-3">
                <LiveStatus state={integrations.gmail} name="Gmail" setup="The samples show how it works." />
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-xl border bg-card p-5 sm:p-6">
          <div className="flex items-start gap-4">
            <Landmark className="mt-1 size-5 shrink-0 text-primary" aria-hidden="true" />
            <div>
              <h2 className="flex flex-wrap items-center gap-2 text-lg font-semibold">
                Bank connection <Badge variant="outline">Optional</Badge>
              </h2>
              <p className="mt-1 max-w-prose text-muted-foreground">
                Uses Plaid, which does not cover UAE banks. For those, import a CSV statement.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {integrations.bank === "connected" && (
                  <Button
                    disabled={busy}
                    onClick={() =>
                      attempt(async () => {
                        const records = await fetchLive(`/api/integrations/bank/transactions?${period}`, z.array(bankTransactionSchema));
                        setSource({ type: "batch", label: "your bank", batch: bankToBatch(records, "bank") });
                      })
                    }
                  >
                    Get transactions
                  </Button>
                )}
                {integrations.bank === "disconnected" && (
                  <ConnectButton provider="bank">Connect a bank</ConnectButton>
                )}
                <Button
                  variant="outline"
                  onClick={() => setSource({ type: "batch", label: "a fictional sample bank feed", batch: bankToBatch(SAMPLE_BANK_TRANSACTIONS, "bank_sample") })}
                >
                  Try a sample bank feed
                </Button>
              </div>
              <div className="mt-3">
                <LiveStatus state={integrations.bank} name="Bank connection" setup="The sample feed shows how it works." />
              </div>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
