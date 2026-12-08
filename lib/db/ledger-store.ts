import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { snapshotSchema } from "@/lib/finance/schemas";
import type { Mutation, Snapshot } from "@/types";
import { fromRow, toRow } from "./mappers";

/** PostgREST caps a response at 1,000 rows by default, so larger tables are read in pages. */
const PAGE = 1000;

async function readAll(client: SupabaseClient, table: string, userId: string, orderBy: string[]) {
  const rows: Record<string, unknown>[] = [];
  for (let from = 0; ; from += PAGE) {
    let query = client.from(table).select("*").eq("user_id", userId);
    for (const column of orderBy) query = query.order(column);
    const { data, error } = await query.range(from, from + PAGE - 1);
    if (error) throw error;
    rows.push(...data.map(fromRow));
    if (data.length < PAGE) return rows;
  }
}

/** `client` must act as the user. The user_id filter is a second guard on top of row level security. */
export async function loadSnapshot(client: SupabaseClient, userId: string): Promise<Snapshot> {
  const [trips, transactions, bookings, dismissedPairs] = await Promise.all([
    readAll(client, "trips", userId, ["id"]),
    readAll(client, "transactions", userId, ["id"]),
    readAll(client, "bookings", userId, ["id"]),
    readAll(client, "dismissed_pairs", userId, ["a", "b"]),
  ]);
  return snapshotSchema.parse({ trips, transactions, bookings, dismissedPairs });
}

/** Write a change that applyMutation has already accepted. Each case is one statement, so it is atomic. */
export async function persistMutation(client: SupabaseClient, userId: string, mutation: Mutation): Promise<void> {
  const save = (table: string, items: object[]) => client.from(table).upsert(items.map((i) => toRow(i, userId)));
  const remove = (table: string, id: string) => client.from(table).delete().eq("id", id).eq("user_id", userId);

  const run = () => {
    switch (mutation.type) {
      case "trip.save":
        return save("trips", [mutation.trip]);
      case "trip.delete":
        return remove("trips", mutation.id);
      case "transaction.save":
        return save("transactions", [mutation.transaction]);
      case "transactions.import":
        return save("transactions", mutation.transactions);
      case "transaction.delete":
        return remove("transactions", mutation.id);
      case "booking.save":
        return save("bookings", [mutation.booking]);
      case "booking.delete":
        return remove("bookings", mutation.id);
      case "duplicate.dismiss":
        return save("dismissed_pairs", [mutation.pair]);
    }
  };
  const { error } = await run();
  if (error) throw error;
}
