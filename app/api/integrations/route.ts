import { currentUser } from "@/lib/auth/server";
import { json, logFailure, fail } from "@/lib/http";
import { googleConfig, plaidConfig } from "@/lib/integrations/config";
import { listConnections } from "@/lib/integrations/connections";

export async function GET() {
  const available = { gmail: googleConfig() !== null, bank: plaidConfig() !== null };
  if (!available.gmail && !available.bank) return json({ gmail: "unconfigured", bank: "unconfigured" });
  try {
    const user = await currentUser();
    const connected = user ? await listConnections(user.id) : [];
    const state = (provider: "gmail" | "bank") => {
      if (!available[provider]) return "unconfigured";
      if (!user) return "signed_out";
      return connected.includes(provider) ? "connected" : "disconnected";
    };
    return json({ gmail: state("gmail"), bank: state("bank") });
  } catch (error) {
    logFailure("integrations.status", error);
    return fail(500, "Connections could not be checked.");
  }
}
