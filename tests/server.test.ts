import { randomBytes } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { safeNextPath } from "@/lib/auth/config";
import { isSameOrigin, readJson } from "@/lib/http";
import { bankToBatch } from "@/lib/imports/bank";
import { googleConfig, plaidConfig, vaultConfig } from "@/lib/integrations/config";
import { decrypt, encrypt } from "@/lib/integrations/crypto";
import { toReceiptEmail } from "@/lib/integrations/google";
import { toBankTransaction } from "@/lib/integrations/plaid";

afterEach(() => vi.unstubAllEnvs());

describe("redirects after sign-in", () => {
  it("stay on this site", () => {
    expect(safeNextPath("/app/settings?x=1")).toBe("/app/settings?x=1");
    for (const bad of [null, "", "https://evil.example", "//evil.example", "/\\evil.example", "/..//evil.example", "javascript:alert(1)", "/\t/evil.example"]) {
      expect(safeNextPath(bad), String(bad)).toBe("/app");
    }
  });
});

describe("request guards", () => {
  const request = (headers: Record<string, string>, body?: string) =>
    new Request("https://roam.example/api/ledger", { method: "POST", headers, body });

  it("accepts only our own origin", () => {
    expect(isSameOrigin(request({ host: "roam.example", origin: "https://roam.example" }))).toBe(true);
    expect(isSameOrigin(request({ host: "roam.example", origin: "https://evil.example" }))).toBe(false);
    expect(isSameOrigin(request({ host: "roam.example", origin: "null" }))).toBe(false);
    expect(isSameOrigin(request({ host: "roam.example" }))).toBe(false);
  });

  it("limits and checks JSON bodies", async () => {
    const type = { "content-type": "application/json" };
    expect(await readJson(request(type, '{"a":1}'), 100)).toEqual({ a: 1 });
    expect(await readJson(request(type, JSON.stringify("x".repeat(200))), 100)).toBeUndefined();
    expect(await readJson(request(type, "{oops"), 100)).toBeUndefined();
    expect(await readJson(request({ "content-type": "text/plain" }, "{}"), 100)).toBeUndefined();
  });
});

describe("credential encryption", () => {
  const key = randomBytes(32);

  it("round-trips, and never repeats a ciphertext", () => {
    const a = encrypt("secret-token", key, "gmail:alice");
    expect(a).not.toContain("secret-token");
    expect(encrypt("secret-token", key, "gmail:alice")).not.toBe(a);
    expect(decrypt(a, key, "gmail:alice")).toBe("secret-token");
  });

  it("fails for another user, another key or altered data", () => {
    const a = encrypt("secret-token", key, "gmail:alice");
    expect(() => decrypt(a, key, "gmail:bob")).toThrow();
    expect(() => decrypt(a, randomBytes(32), "gmail:alice")).toThrow();
    const parts = a.split(".");
    parts[3] = Buffer.from("tampered").toString("base64url");
    expect(() => decrypt(parts.join("."), key, "gmail:alice")).toThrow();
  });
});

describe("integration configuration", () => {
  it("is off unless every required value is present", () => {
    vi.stubEnv("GOOGLE_CLIENT_ID", "id");
    vi.stubEnv("GOOGLE_CLIENT_SECRET", "secret");
    expect(googleConfig()).toBeNull();
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "publishable");
    vi.stubEnv("SUPABASE_SECRET_KEY", "server");
    vi.stubEnv("INTEGRATION_ENCRYPTION_KEY", "too-short");
    expect(vaultConfig()).toBeNull();
    vi.stubEnv("INTEGRATION_ENCRYPTION_KEY", randomBytes(32).toString("base64"));
    expect(googleConfig()).not.toBeNull();
    expect(plaidConfig()).toBeNull();
  });
});

describe("provider responses", () => {
  const encode = (text: string) => ({ data: Buffer.from(text).toString("base64url") });

  it("reads nested Gmail parts, preferring plain text", () => {
    const email = toReceiptEmail({
      id: "m1",
      internalDate: String(Date.UTC(2026, 6, 14, 10)),
      payload: {
        headers: [{ name: "From", value: "Cafe <a@cafe.example>" }, { name: "Subject", value: "Receipt" }],
        mimeType: "multipart/mixed",
        parts: [{ mimeType: "multipart/alternative", parts: [{ mimeType: "text/html", body: encode("<p>no</p>") }, { mimeType: "text/plain", body: encode("Total: AED 5.00") }] }],
      },
    });
    expect(email).toEqual({ id: "m1", from: "Cafe <a@cafe.example>", subject: "Receipt", date: "2026-07-14", body: "Total: AED 5.00" });
  });

  it("maps Plaid signs: positive is money out", () => {
    const base = { transaction_id: "t", date: "2026-07-14", name: "Shop", iso_currency_code: "USD", pending: false };
    const { candidates, issues } = bankToBatch(
      [toBankTransaction({ ...base, amount: 12.5 }), toBankTransaction({ ...base, amount: -3.1 }), toBankTransaction({ ...base, amount: 1, iso_currency_code: null })],
      "bank",
    );
    expect(candidates.map((c) => [c.kind, c.amountMinor])).toEqual([["expense", 1250], ["refund", 310]]);
    expect(issues).toHaveLength(1);
  });
});
