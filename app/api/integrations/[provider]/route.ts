import { currentUser } from "@/lib/auth/server";
import { fail, isSameOrigin, json, logFailure } from "@/lib/http";
import { googleConfig, plaidConfig } from "@/lib/integrations/config";
import { deleteConnection, readConnection } from "@/lib/integrations/connections";
import { revokeGmail } from "@/lib/integrations/google";
import { removeBankItem } from "@/lib/integrations/plaid";

/** Disconnect: revoke access at the provider, then delete the stored credential. */
export async function DELETE(request: Request, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  if (!isSameOrigin(request)) return fail(403, "This request did not come from ROAM Budget.");
  if (provider !== "gmail" && provider !== "bank") return fail(404, "Unknown connection.");
  if (!(provider === "gmail" ? googleConfig() : plaidConfig())) return fail(404, "That connection is not set up.");
  const user = await currentUser();
  if (!user) return fail(401, "Sign in first.");
  try {
    // A provider outage must not stop someone from removing their credential here.
    try {
      const credential = await readConnection(user.id, provider);
      if (credential) await (provider === "gmail" ? revokeGmail(credential) : removeBankItem(credential));
    } catch (error) {
      logFailure("integrations.revoke", error);
    }
    await deleteConnection(user.id, provider);
    return json({ ok: true });
  } catch (error) {
    logFailure("integrations.disconnect", error);
    return fail(500, "The connection could not be removed.");
  }
}
