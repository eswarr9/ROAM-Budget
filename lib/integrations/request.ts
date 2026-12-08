import "server-only";
import type { z } from "zod";

export class ProviderError extends Error {
  readonly status: number;
  constructor(provider: string, status: number) {
    super(`${provider} responded with ${status}`);
    this.name = "ProviderError";
    this.status = status;
  }
}

/** Call a provider and validate what comes back. Errors carry the status only, never the response body. */
export async function providerRequest<T>(
  provider: string,
  url: string,
  init: RequestInit,
  schema: z.ZodType<T>,
): Promise<T> {
  const response = await fetch(url, { ...init, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new ProviderError(provider, response.status);
  return schema.parse(await response.json());
}
