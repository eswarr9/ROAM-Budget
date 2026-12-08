import "server-only";
import { NextResponse } from "next/server";

export function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

export const fail = (status: number, error: string) => json({ error }, status);

/** Log what failed without request bodies, tokens or personal data. */
export function logFailure(where: string, error: unknown) {
  const code = error && typeof error === "object" && "code" in error ? ` code=${String(error.code)}` : "";
  console.error(`[${where}] ${error instanceof Error ? error.name : "error"}${code}`);
}

/** Cookies authenticate these routes, so state-changing requests must come from our own pages. */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  return origin !== null && URL.canParse(origin) && new URL(origin).host === host;
}

/** Read a JSON body without buffering more than `limit` bytes. Returns undefined when it is too big or malformed. */
export async function readJson(request: Request, limit: number): Promise<unknown> {
  if (!request.body || !request.headers.get("content-type")?.startsWith("application/json")) return undefined;
  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = request.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      return undefined;
    }
    chunks.push(value);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    return undefined;
  }
}
