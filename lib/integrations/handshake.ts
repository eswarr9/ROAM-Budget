import "server-only";
import { cookies } from "next/headers";
import type { Provider } from "./connections";

/*
 * A short-lived, HTTP-only cookie that ties a provider's redirect back to the
 * browser and the user that started it.
 */

const name = (provider: Provider) => `roam-connect-${provider}`;
const options = (provider: Provider) => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: `/api/integrations/${provider}`,
});

export async function startHandshake(provider: Provider, values: string[]) {
  (await cookies()).set(name(provider), JSON.stringify(values), { ...options(provider), maxAge: 30 * 60 });
}

/** Single use: reading it also clears it. */
export async function takeHandshake(provider: Provider): Promise<string[] | null> {
  const store = await cookies();
  const raw = store.get(name(provider))?.value;
  store.set(name(provider), "", { ...options(provider), maxAge: 0 });
  try {
    const values: unknown = raw && JSON.parse(raw);
    return Array.isArray(values) && values.every((v) => typeof v === "string") ? values : null;
  } catch {
    return null;
  }
}
