import { currentUser, userClient } from "@/lib/auth/server";
import { loadSnapshot, persistMutation } from "@/lib/db/ledger-store";
import { applyMutation, LedgerError } from "@/lib/finance/ledger";
import { mutationSchema } from "@/lib/finance/schemas";
import { fail, isSameOrigin, json, logFailure, readJson } from "@/lib/http";

const MAX_BODY = 3 * 1024 * 1024;

async function session() {
  const [client, user] = [await userClient(), await currentUser()];
  return client && user ? { client, user } : null;
}

export async function GET() {
  const auth = await session();
  if (!auth) return fail(401, "Sign in to see your trips.");
  try {
    return json(await loadSnapshot(auth.client, auth.user.id));
  } catch (error) {
    logFailure("ledger.load", error);
    return fail(500, "Your trips could not be loaded. Try again in a moment.");
  }
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return fail(403, "This request did not come from ROAM Budget.");
  const auth = await session();
  if (!auth) return fail(401, "Your session has ended. Sign in again.");

  const parsed = mutationSchema.safeParse(await readJson(request, MAX_BODY));
  if (!parsed.success) return fail(400, "That change is not valid.");

  try {
    // Check the ledger rules against the user's stored data, never against what the browser claims.
    applyMutation(await loadSnapshot(auth.client, auth.user.id), parsed.data);
    await persistMutation(auth.client, auth.user.id, parsed.data);
    return json({ ok: true });
  } catch (error) {
    if (error instanceof LedgerError) return fail(409, error.message);
    logFailure("ledger.save", error);
    return fail(500, "That change could not be saved. Try again in a moment.");
  }
}
