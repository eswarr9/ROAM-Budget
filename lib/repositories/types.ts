import type { Mutation, Snapshot, StorageMode } from "@/types";

export interface LedgerRepository {
  mode: StorageMode;
  load(): Promise<{ snapshot: Snapshot; notice?: string }>;
  /** Persist one change and return the resulting ledger. Rejects with a user-readable message. */
  mutate(current: Snapshot, mutation: Mutation): Promise<Snapshot>;
}
