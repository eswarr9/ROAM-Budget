import { applyMutation, LedgerError } from "@/lib/finance/ledger";
import { snapshotSchema } from "@/lib/finance/schemas";
import type { Mutation, Snapshot } from "@/types";
import type { LedgerRepository } from "./types";

async function request(init?: RequestInit): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch("/api/ledger", { cache: "no-store", ...init });
  } catch {
    throw new LedgerError("You appear to be offline. Check your connection and try again.");
  }
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message = body && typeof body === "object" && "error" in body ? String(body.error) : null;
    throw new LedgerError(message ?? "The server could not complete that. Try again in a moment.");
  }
  return body;
}

/** Talks to /api/ledger, which authorises and validates every change on the server. */
export class CloudRepository implements LedgerRepository {
  readonly mode = "cloud";

  async load() {
    return { snapshot: snapshotSchema.parse(await request()) };
  }

  async mutate(current: Snapshot, mutation: Mutation) {
    await request({
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(mutation),
    });
    return applyMutation(current, mutation);
  }
}
