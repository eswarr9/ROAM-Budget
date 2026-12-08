import type { Metadata } from "next";
import { LedgerGate } from "@/components/app-shell/ledger-gate";
import { TopBar } from "@/components/app-shell/top-bar";
import { LedgerProvider } from "@/hooks/use-ledger";
import { supabaseConfig } from "@/lib/auth/config";
import { currentUser } from "@/lib/auth/server";

export const metadata: Metadata = { robots: { index: false } };

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  const mode = user ? "cloud" : "demo";
  return (
    <LedgerProvider key={user?.id ?? "demo"} mode={mode}>
      <TopBar mode={mode} email={user?.email ?? null} authAvailable={supabaseConfig() !== null} />
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 print:p-0">
        <LedgerGate>{children}</LedgerGate>
      </main>
    </LedgerProvider>
  );
}
