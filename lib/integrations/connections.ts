import "server-only";
import { createClient } from "@supabase/supabase-js";
import { vaultConfig } from "./config";
import { decrypt, encrypt } from "./crypto";

export type Provider = "gmail" | "bank";

const context = (userId: string, provider: Provider) => `${provider}:${userId}`;

/*
 * This client bypasses row level security, so it stays inside this file and
 * every query filters by a user id that currentUser() has verified.
 */
function vault() {
  const config = vaultConfig();
  if (!config) throw new Error("Integrations are not configured");
  const client = createClient(config.url, config.secretKey, { auth: { persistSession: false, autoRefreshToken: false } });
  return { table: client.from("integration_connections"), key: config.encryptionKey };
}

export async function saveConnection(userId: string, provider: Provider, credential: string) {
  const { table, key } = vault();
  const { error } = await table.upsert({
    user_id: userId,
    provider,
    encrypted_credentials: encrypt(credential, key, context(userId, provider)),
  });
  if (error) throw error;
}

export async function readConnection(userId: string, provider: Provider): Promise<string | null> {
  const { table, key } = vault();
  const { data, error } = await table.select("encrypted_credentials").eq("user_id", userId).eq("provider", provider).maybeSingle();
  if (error) throw error;
  return data ? decrypt(String(data.encrypted_credentials), key, context(userId, provider)) : null;
}

export async function listConnections(userId: string): Promise<Provider[]> {
  const { data, error } = await vault().table.select("provider").eq("user_id", userId);
  if (error) throw error;
  return data.map((row) => row.provider as Provider);
}

export async function deleteConnection(userId: string, provider: Provider) {
  const { error } = await vault().table.delete().eq("user_id", userId).eq("provider", provider);
  if (error) throw error;
}
