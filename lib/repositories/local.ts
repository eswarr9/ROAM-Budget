import { createDemoSnapshot } from "@/fixtures/demo";
import { applyMutation, LedgerError } from "@/lib/finance/ledger";
import { mutationSchema, snapshotSchema } from "@/lib/finance/schemas";
import type { Mutation, Snapshot } from "@/types";
import type { LedgerRepository } from "./types";

export const STORAGE_KEY = "roam-budget:ledger";
export const RECOVERY_KEY = "roam-budget:ledger:unreadable";
export const STORAGE_VERSION = 1;

/**
 * When the stored shape changes, raise STORAGE_VERSION and add a step here:
 * MIGRATIONS[n] turns version n data into version n + 1.
 */
const MIGRATIONS: Record<number, (data: unknown) => unknown> = {};

type Store = Pick<Storage, "getItem" | "setItem">;

export function decode(raw: string): Snapshot | null {
  try {
    const envelope = JSON.parse(raw) as { version?: unknown; data?: unknown };
    if (typeof envelope.version !== "number" || envelope.version > STORAGE_VERSION) return null;
    let data = envelope.data;
    for (let version = envelope.version; version < STORAGE_VERSION; version++) {
      const step = MIGRATIONS[version];
      if (!step) return null;
      data = step(data);
    }
    return snapshotSchema.parse(data);
  } catch {
    return null;
  }
}

export class LocalRepository implements LedgerRepository {
  readonly mode = "demo";
  private readonly store: Store;

  constructor(store: Store) {
    this.store = store;
  }

  private write(snapshot: Snapshot) {
    try {
      this.store.setItem(STORAGE_KEY, JSON.stringify({ version: STORAGE_VERSION, data: snapshot }));
    } catch {
      throw new LedgerError("Your browser could not save this change. Its storage may be full or turned off.");
    }
  }

  async load() {
    const raw = this.store.getItem(STORAGE_KEY);
    const saved = raw === null ? null : decode(raw);
    if (saved) return { snapshot: saved };

    const snapshot = createDemoSnapshot();
    try {
      if (raw !== null) this.store.setItem(RECOVERY_KEY, raw);
      this.write(snapshot);
    } catch {
      return { snapshot, notice: "This browser could not save data, so changes will not be kept." };
    }
    if (raw === null) return { snapshot };
    return {
      snapshot,
      notice: "Saved data could not be read, so the demo was restored. The old data was kept aside in this browser.",
    };
  }

  async mutate(current: Snapshot, mutation: Mutation) {
    const parsed = mutationSchema.safeParse(mutation);
    if (!parsed.success) throw new LedgerError(parsed.error.issues[0]?.message ?? "That change is not valid.");
    // Start from what is stored, not from memory: another tab may have saved since.
    const raw = this.store.getItem(STORAGE_KEY);
    const next = applyMutation((raw && decode(raw)) || current, parsed.data);
    this.write(next);
    return next;
  }

  async reset() {
    const snapshot = createDemoSnapshot();
    this.write(snapshot);
    return snapshot;
  }
}
