import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth/server";
import { logFailure } from "@/lib/http";
import { googleConfig, plaidConfig } from "@/lib/integrations/config";
import { gmailConsentUrl } from "@/lib/integrations/google";
import { startHandshake } from "@/lib/integrations/handshake";
import { createBankLink } from "@/lib/integrations/plaid";
import { siteUrl } from "@/lib/site";

export async function GET(_: Request, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  const back = (result: string) => NextResponse.redirect(`${siteUrl()}/app/settings?connection=${result}`);
  const user = await currentUser();
  if (!user) return NextResponse.redirect(`${siteUrl()}/login?next=/app/settings`);
  try {
    if (provider === "gmail" && googleConfig()) {
      const [state, verifier] = [randomBytes(32).toString("base64url"), randomBytes(32).toString("base64url")];
      await startHandshake("gmail", [user.id, state, verifier]);
      return NextResponse.redirect(gmailConsentUrl(state, verifier));
    }
    if (provider === "bank" && plaidConfig()) {
      const { linkToken, url } = await createBankLink(user.id);
      await startHandshake("bank", [user.id, linkToken]);
      return NextResponse.redirect(url);
    }
    return back("unavailable");
  } catch (error) {
    logFailure("integrations.connect", error);
    return back("failed");
  }
}
