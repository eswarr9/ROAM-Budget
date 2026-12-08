import "server-only";
import { supabaseConfig } from "@/lib/auth/config";

const env = (name: string) => process.env[name]?.trim() || null;

/** What every integration needs: accounts, a place to store credentials, and a key to encrypt them. */
export function vaultConfig() {
  const supabase = supabaseConfig();
  const secretKey = env("SUPABASE_SECRET_KEY");
  const encryptionKey = Buffer.from(env("INTEGRATION_ENCRYPTION_KEY") ?? "", "base64");
  return supabase && secretKey && encryptionKey.length === 32 ? { url: supabase.url, secretKey, encryptionKey } : null;
}

export function googleConfig() {
  const clientId = env("GOOGLE_CLIENT_ID");
  const clientSecret = env("GOOGLE_CLIENT_SECRET");
  return vaultConfig() && clientId && clientSecret ? { clientId, clientSecret } : null;
}

export function plaidConfig() {
  const clientId = env("PLAID_CLIENT_ID");
  const secret = env("PLAID_SECRET");
  const name = env("PLAID_ENV") ?? "sandbox";
  if (!vaultConfig() || !clientId || !secret || !["sandbox", "production"].includes(name)) return null;
  const countries = (env("PLAID_COUNTRY_CODES") ?? "US").split(",").map((c) => c.trim().toUpperCase());
  return { clientId, secret, baseUrl: `https://${name}.plaid.com`, countries };
}
