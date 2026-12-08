import "server-only";
import { currentUser } from "@/lib/auth/server";
import { daysBetween, isIsoDate } from "@/lib/finance/dates";
import { fail, json, logFailure } from "@/lib/http";
import { readConnection, type Provider } from "./connections";
import { ProviderError } from "./request";

/** Shared body of the two "fetch from provider" routes. */
export async function fetchFromProvider(
  request: Request,
  provider: Provider,
  configured: boolean,
  load: (credential: string, from: string, to: string) => Promise<unknown>,
) {
  if (!configured) return fail(404, "This connection is not set up on this deployment.");
  const user = await currentUser();
  if (!user) return fail(401, "Sign in first.");
  const params = new URL(request.url).searchParams;
  const [from, to] = [params.get("from") ?? "", params.get("to") ?? ""];
  if (!isIsoDate(from) || !isIsoDate(to) || from > to || daysBetween(from, to) > 730) {
    return fail(400, "Choose a period of up to two years.");
  }
  try {
    const credential = await readConnection(user.id, provider);
    if (!credential) return fail(409, "Connect this source first.");
    return json(await load(credential, from, to));
  } catch (error) {
    logFailure(`integrations.${provider}`, error);
    const expired = error instanceof ProviderError && [400, 401, 403].includes(error.status);
    return expired
      ? fail(502, "Access was refused. Disconnect in Settings, then connect again.")
      : fail(502, "That source could not be reached. Try again in a moment.");
  }
}
