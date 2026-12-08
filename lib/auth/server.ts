import "server-only";
import { createServerClient } from "@supabase/ssr";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { cache } from "react";
import { supabaseConfig } from "./config";

/** A Supabase client acting as the signed-in user, so row level security applies to every query. */
export async function userClient() {
  const config = supabaseConfig();
  if (!config) return null;
  const store = await cookies();
  return createServerClient(config.url, config.key, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (items) => {
        try {
          for (const { name, value, options } of items) store.set(name, value, options);
        } catch {
          // Server Components cannot set cookies. proxy.ts refreshes the session instead.
        }
      },
    },
  });
}

/** The signed-in user, verified with Supabase rather than read from the cookie. */
export const currentUser = cache(async () => {
  const client = await userClient();
  if (!client) return null;
  const { data, error } = await client.auth.getUser();
  // During an outage, fail visibly. Returning null would show a signed-in user the demo trips.
  if (isAuthRetryableFetchError(error)) throw error;
  return data.user ? { id: data.user.id, email: data.user.email ?? null } : null;
});
