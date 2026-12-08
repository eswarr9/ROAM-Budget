import { NextResponse, type NextRequest } from "next/server";
import { currentUser } from "@/lib/auth/server";
import { logFailure } from "@/lib/http";
import { saveConnection } from "@/lib/integrations/connections";
import { exchangeGmailCode } from "@/lib/integrations/google";
import { takeHandshake } from "@/lib/integrations/handshake";
import { finishBankLink } from "@/lib/integrations/plaid";
import { siteUrl } from "@/lib/site";

export async function GET(request: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  const back = (result: string) => NextResponse.redirect(`${siteUrl()}/app/settings?connection=${result}`);
  if (provider !== "gmail" && provider !== "bank") return back("unavailable");
  try {
    const [user, handshake] = [await currentUser(), await takeHandshake(provider)];
    if (!user || !handshake || handshake[0] !== user.id) return back("failed");

    let credential: string | null;
    if (provider === "gmail") {
      const [, state, verifier] = handshake;
      const code = request.nextUrl.searchParams.get("code");
      if (!state || request.nextUrl.searchParams.get("state") !== state) return back("failed");
      if (!code) return back("cancelled");
      credential = await exchangeGmailCode(code, verifier);
    } else {
      credential = await finishBankLink(handshake[1]);
    }
    if (!credential) return back("cancelled");
    await saveConnection(user.id, provider, credential);
    return back("connected");
  } catch (error) {
    logFailure("integrations.callback", error);
    return back("failed");
  }
}
