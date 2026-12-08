import type { Metadata } from "next";
import { SettingsPage } from "@/components/settings-page";
import { currentUser } from "@/lib/auth/server";

export const metadata: Metadata = { title: "Settings" };

const RESULTS: Record<string, string> = {
  connected: "Connected.",
  cancelled: "The connection was not completed. Nothing was saved.",
  failed: "The connection did not work. Try again in a moment.",
  unavailable: "That connection is not set up on this site.",
};

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [user, { connection }] = [await currentUser(), await searchParams];
  return (
    <SettingsPage
      email={user?.email ?? null}
      connectionResult={typeof connection === "string" && Object.hasOwn(RESULTS, connection) ? RESULTS[connection] : null}
    />
  );
}
