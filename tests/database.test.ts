import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { fromRow, toRow } from "@/lib/db/mappers";
import { snapshotSchema } from "@/lib/finance/schemas";
import { demo, tx, uuid } from "./helpers";

/*
 * Runs the real migration in an in-process PostgreSQL, with stand-ins for the
 * parts Supabase provides (auth schema and roles), and checks it as two users.
 */

const ALICE = uuid(901);
const BOB = uuid(902);
let db: PGlite;

type Row = Record<string, unknown>;

async function as<T>(role: string, userId: string, work: (run: (sql: string, params?: unknown[]) => Promise<Row[]>) => Promise<T>) {
  return db.transaction(async (t) => {
    await t.exec(`set local role ${role}; set local request.user_id = '${userId}';`);
    return work(async (sql, params) => (await t.query<Row>(sql, params)).rows);
  });
}

function insert(table: string, row: Row): [string, unknown[]] {
  const keys = Object.keys(row);
  const values = keys.map((k) => (k === "category_budgets" ? JSON.stringify(row[k]) : row[k]));
  return [`insert into public.${table} (${keys.join(", ")}) values (${keys.map((_, i) => `$${i + 1}`).join(", ")})`, values];
}

const alice = <T,>(work: Parameters<typeof as<T>>[2]) => as("authenticated", ALICE, work);
const bob = <T,>(work: Parameters<typeof as<T>>[2]) => as("authenticated", BOB, work);

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.user_id', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated, service_role;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    insert into auth.users values ('${ALICE}'), ('${BOB}');
  `);
  for (const file of readdirSync("supabase/migrations").sort()) {
    await db.exec(readFileSync(`supabase/migrations/${file}`, "utf8"));
  }
  const { snapshot } = demo();
  await alice(async (run) => {
    for (const t of snapshot.trips) await run(...insert("trips", toRow(t, ALICE)));
    for (const b of snapshot.bookings) await run(...insert("bookings", toRow(b, ALICE)));
    for (const t of snapshot.transactions) await run(...insert("transactions", toRow(t, ALICE)));
  });
});

describe("database", () => {
  const { snapshot, trip } = demo();
  const tour = snapshot.transactions.find((t) => t.merchant.includes("Island Day Tour") && t.kind === "expense")!;

  it("stores and returns the demo ledger unchanged", async () => {
    const read = (table: string) =>
      alice(async (run) => (await run(`select row_to_json(r) as r from public.${table} r order by id`)).map((x) => fromRow(x.r as Row)));
    const stored = snapshotSchema.parse({
      trips: await read("trips"), transactions: await read("transactions"), bookings: await read("bookings"), dismissedPairs: [],
    });
    const plain = (list: { id: string }[]) =>
      [...list].sort((a, b) => a.id.localeCompare(b.id)).map((x) => ({ ...x, createdAt: undefined }));
    expect(plain(stored.trips)).toEqual(plain(snapshot.trips));
    expect(plain(stored.transactions)).toEqual(plain(snapshot.transactions));
    expect(plain(stored.bookings)).toEqual(plain(snapshot.bookings));
  });

  it("hides every row from other users", async () => {
    for (const table of ["trips", "bookings", "transactions", "dismissed_pairs"]) {
      expect(await bob((run) => run(`select * from public.${table}`))).toEqual([]);
    }
    expect(await bob((run) => run("update public.trips set name = 'x' returning id"))).toEqual([]);
    expect(await bob((run) => run("delete from public.transactions returning id"))).toEqual([]);
  });

  it("stops a user from writing as, or into the trip of, someone else", async () => {
    await expect(bob((run) => run(...insert("transactions", toRow(tx(), ALICE))))).rejects.toThrow(/row-level security/);
    await expect(bob((run) => run(...insert("transactions", toRow(tx(), BOB))))).rejects.toThrow(/foreign key/);
    const takeover = insert("trips", toRow({ ...trip, name: "Taken" }, BOB));
    await expect(bob((run) => run(`${takeover[0]} on conflict (id) do update set name = excluded.name`, takeover[1]))).rejects.toThrow(
      /row-level security/,
    );
  });

  it("gives visitors who are not signed in nothing", async () => {
    await expect(as("anon", "", (run) => run("select * from public.trips"))).rejects.toThrow(/permission denied/);
  });

  it("keeps provider credentials away from user sessions", async () => {
    const sql = "select * from public.integration_connections";
    await expect(alice((run) => run(sql))).rejects.toThrow(/permission denied/);
    expect(await as("service_role", "", (run) => run(sql))).toEqual([]);
  });

  it("enforces the refund ceiling and currency", async () => {
    const refund = { kind: "refund" as const, refundOfId: tour.id };
    await expect(alice((run) => run(...insert("transactions", toRow(tx({ ...refund, amountMinor: 20_001 }), ALICE))))).rejects.toThrow(/refunds exceed/);
    await expect(
      alice((run) => run(...insert("transactions", toRow(tx({ ...refund, currency: "USD", fxRate: "3.67" }), ALICE)))),
    ).rejects.toThrow(/match the currency/);
    await expect(alice((run) => run("update public.transactions set amount_minor = 5999 where id = $1", [tour.id]))).rejects.toThrow(/refunds exceed/);
  });

  it("locks the home currency and rejects bad rates", async () => {
    await expect(alice((run) => run("update public.trips set home_currency = 'USD' where id = $1", [trip.id]))).rejects.toThrow(/home currency/);
    await expect(alice((run) => run(...insert("transactions", toRow(tx({ fxRate: "0" }), ALICE))))).rejects.toThrow(/check constraint/);
  });

  it("keeps payments when a booking goes, and removes everything with a trip", async () => {
    const count = async (sql: string) => Number((await alice((run) => run(`select count(*) as n from public.${sql}`)))[0].n);
    const before = await count("transactions");
    await alice((run) => run("delete from public.bookings where id = $1", [tour.bookingId]));
    expect(await count("transactions")).toBe(before);
    expect(await count(`transactions where booking_id = '${tour.bookingId}'`)).toBe(0);
    await alice((run) => run("delete from public.trips where id = $1", [trip.id]));
    expect(await count(`transactions where trip_id = '${trip.id}'`)).toBe(0);
    expect(await count(`bookings where trip_id = '${trip.id}'`)).toBe(0);
  });
});
