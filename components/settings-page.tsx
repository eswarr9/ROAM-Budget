"use client";

import { useTheme } from "next-themes";
import { useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { PageHeader, Panel } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { useIntegrations, type IntegrationState } from "@/hooks/use-integrations";
import { useLedger } from "@/hooks/use-ledger";
import { downloadFile } from "@/lib/download";
import { todayIso } from "@/lib/finance/dates";
import { backupJson } from "@/lib/finance/export";

const STATE_TEXT: Record<IntegrationState, string> = {
  loading: "Checking…",
  error: "Could not be checked",
  unconfigured: "Not set up on this deployment",
  signed_out: "Sign in to connect",
  disconnected: "Available, not connected",
  connected: "Connected",
};

const THEMES = ["system", "light", "dark"] as const;
const subscribe = () => () => {};

function ThemeChoice() {
  const { theme, setTheme } = useTheme();
  // The saved theme is only known in the browser, so nothing is marked selected until then.
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  return (
    <div role="group" aria-label="Theme" className="inline-flex gap-1 rounded-lg bg-muted p-1">
      {THEMES.map((value) => (
        <button
          key={value}
          type="button"
          aria-pressed={mounted && theme === value}
          onClick={() => setTheme(value)}
          className="h-9 rounded-md px-4 font-medium text-muted-foreground capitalize aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-xs"
        >
          {value}
        </button>
      ))}
    </div>
  );
}

function Connection({ name, state, provider }: { name: string; state: IntegrationState; provider: "gmail" | "bank" }) {
  const [busy, setBusy] = useState(false);
  const disconnect = async () => {
    setBusy(true);
    const response = await fetch(`/api/integrations/${provider}`, { method: "DELETE" }).catch(() => null);
    if (response?.ok) window.location.reload();
    else {
      toast.error(`${name} could not be disconnected. Try again in a moment.`);
      setBusy(false);
    }
  };
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
      <div>
        <p className="font-medium">{name}</p>
        <p className="text-sm text-muted-foreground">{STATE_TEXT[state]}</p>
      </div>
      {state === "connected" && (
        <Button variant="outline" size="sm" disabled={busy} onClick={disconnect}>
          Disconnect
        </Button>
      )}
    </li>
  );
}

export function SettingsPage({ email, connectionResult }: { email: string | null; connectionResult: string | null }) {
  const { mode, snapshot, resetDemo } = useLedger();
  const integrations = useIntegrations();
  const [confirming, setConfirming] = useState(false);

  return (
    <div className="max-w-3xl">
      <PageHeader title="Settings" />
      <div className="space-y-5">
        <Panel title="Appearance">
          <ThemeChoice />
        </Panel>

        <Panel title="Your data">
          <p className="max-w-prose text-muted-foreground">
            {mode === "demo"
              ? "You are in demo mode. Trips are stored in this browser only, so clearing site data removes them and other devices cannot see them."
              : `Signed in as ${email}. Trips are stored in this deployment's database.`}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={() => downloadFile(`roam-budget-backup-${todayIso()}.json`, backupJson(snapshot), "application/json")}
            >
              Download a copy
            </Button>
            {mode === "demo" && (
              <Button variant="destructive" onClick={() => setConfirming(true)}>
                Reset demo data
              </Button>
            )}
          </div>
        </Panel>

        <Panel title="Connections">
          {connectionResult && <p role="status" className="mb-4 rounded-lg bg-accent p-3 text-accent-foreground">{connectionResult}</p>}
          <ul className="divide-y">
            <Connection name="Gmail" provider="gmail" state={integrations.gmail} />
            <Connection name="Bank" provider="bank" state={integrations.bank} />
          </ul>
        </Panel>
      </div>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Reset demo data?"
        description="Every trip and change in this browser is replaced with the original sample trips. This cannot be undone."
        action="Reset demo data"
        onConfirm={() => void resetDemo()}
      />
    </div>
  );
}
