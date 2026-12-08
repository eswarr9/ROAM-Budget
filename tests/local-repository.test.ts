import { beforeEach, describe, expect, it } from "vitest";
import { LocalRepository, RECOVERY_KEY, STORAGE_KEY, STORAGE_VERSION } from "@/lib/repositories/local";
import { tx } from "./helpers";

class MemoryStore {
  data = new Map<string, string>();
  full = false;
  getItem(key: string) {
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    if (this.full) throw new Error("QuotaExceededError");
    this.data.set(key, value);
  }
}

let store: MemoryStore;
let repository: LocalRepository;
beforeEach(() => {
  store = new MemoryStore();
  repository = new LocalRepository(store);
});

describe("LocalRepository", () => {
  it("seeds the demo, keeps changes and resets", async () => {
    const { snapshot } = await repository.load();
    const changed = await repository.mutate(snapshot, { type: "transaction.save", transaction: tx() });
    expect(changed.transactions).toHaveLength(snapshot.transactions.length + 1);
    expect((await new LocalRepository(store).load()).snapshot).toEqual(changed);
    expect(JSON.parse(store.getItem(STORAGE_KEY)!).version).toBe(STORAGE_VERSION);
    expect(await repository.reset()).toEqual(snapshot);
  });

  it.each(["{broken", '{"version":999,"data":{}}', '{"version":1,"data":{"trips":"x"}}'])(
    "keeps unreadable data aside: %s",
    async (raw) => {
      store.setItem(STORAGE_KEY, raw);
      const { snapshot, notice } = await repository.load();
      expect(snapshot.trips).toHaveLength(2);
      expect(notice).toBeTruthy();
      expect(store.getItem(RECOVERY_KEY)).toBe(raw);
    },
  );

  it("builds on changes saved by another tab", async () => {
    const { snapshot } = await repository.load();
    const otherTab = new LocalRepository(store);
    await otherTab.mutate(snapshot, { type: "transaction.save", transaction: tx() });
    const result = await repository.mutate(snapshot, { type: "trip.delete", id: snapshot.trips[1].id });
    expect(result.transactions.some((t) => t.id === tx().id)).toBe(true);
  });

  it("rejects invalid changes and reports full storage", async () => {
    const { snapshot } = await repository.load();
    await expect(
      repository.mutate(snapshot, { type: "transaction.save", transaction: tx({ amountMinor: 1.5 }) }),
    ).rejects.toThrow();
    store.full = true;
    await expect(repository.mutate(snapshot, { type: "transaction.save", transaction: tx() })).rejects.toThrow(/storage/);
  });
});
