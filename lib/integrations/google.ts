import "server-only";
import { createHash } from "node:crypto";
import { z } from "zod";
import type { ReceiptEmail } from "@/lib/imports/email";
import { siteUrl } from "@/lib/site";
import { googleConfig } from "./config";
import { providerRequest } from "./request";

const SCOPE = "https://www.googleapis.com/auth/gmail.readonly";
const API = "https://gmail.googleapis.com/gmail/v1/users/me/messages";
const MAX_MESSAGES = 25;

const redirectUri = () => `${siteUrl()}/api/integrations/gmail/callback`;

function config() {
  const value = googleConfig();
  if (!value) throw new Error("Gmail is not configured");
  return value;
}

export function gmailConsentUrl(state: string, verifier: string): string {
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: config().clientId,
    redirect_uri: redirectUri(),
    response_type: "code",
    scope: SCOPE,
    access_type: "offline",
    prompt: "consent",
    state,
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: "S256",
  }).toString();
  return url.toString();
}

const tokenSchema = z.object({
  access_token: z.string(),
  refresh_token: z.string().optional(),
  scope: z.string().default(""),
});

function tokenRequest(params: Record<string, string>) {
  const { clientId, clientSecret } = config();
  return providerRequest(
    "google",
    "https://oauth2.googleapis.com/token",
    { method: "POST", body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, ...params }) },
    tokenSchema,
  );
}

/** Returns a refresh token, or null when the user did not grant read access to Gmail. */
export async function exchangeGmailCode(code: string, verifier: string): Promise<string | null> {
  const token = await tokenRequest({
    grant_type: "authorization_code", code, code_verifier: verifier, redirect_uri: redirectUri(),
  });
  return token.refresh_token && token.scope.split(" ").includes(SCOPE) ? token.refresh_token : null;
}

interface Part {
  mimeType?: string;
  body?: { data?: string };
  parts?: Part[];
}
const partSchema: z.ZodType<Part> = z.lazy(() =>
  z.object({
    mimeType: z.string().optional(),
    body: z.object({ data: z.string().optional() }).optional(),
    parts: z.array(partSchema).optional(),
  }),
);
const messageSchema = z.object({
  id: z.string(),
  internalDate: z.string().regex(/^\d+$/),
  payload: z.intersection(
    partSchema,
    z.object({ headers: z.array(z.object({ name: z.string(), value: z.string() })).default([]) }),
  ),
});

function findPart(part: Part, mimeType: string): string | null {
  if (part.mimeType === mimeType && part.body?.data) return Buffer.from(part.body.data, "base64url").toString("utf8");
  for (const child of part.parts ?? []) {
    const found = findPart(child, mimeType);
    if (found) return found;
  }
  return null;
}

export function toReceiptEmail(message: z.infer<typeof messageSchema>): ReceiptEmail {
  const header = (name: string) => message.payload.headers.find((h) => h.name.toLowerCase() === name)?.value ?? "";
  return {
    id: message.id,
    from: header("from").slice(0, 500),
    subject: header("subject").slice(0, 1000),
    date: new Date(Number(message.internalDate)).toISOString().slice(0, 10),
    body: (findPart(message.payload, "text/plain") ?? findPart(message.payload, "text/html") ?? "").slice(0, 20_000),
  };
}

export async function fetchReceipts(refreshToken: string, from: string, to: string): Promise<ReceiptEmail[]> {
  const { access_token } = await tokenRequest({ grant_type: "refresh_token", refresh_token: refreshToken });
  const init = { headers: { Authorization: `Bearer ${access_token}` } };
  const query = new URLSearchParams({
    q: `after:${from.replaceAll("-", "/")} before:${to.replaceAll("-", "/")} {receipt invoice refund "booking confirmation" "payment confirmation"}`,
    maxResults: String(MAX_MESSAGES),
  });
  const list = await providerRequest(
    "gmail", `${API}?${query}`, init, z.object({ messages: z.array(z.object({ id: z.string() })).default([]) }),
  );
  return Promise.all(
    list.messages.map(async ({ id }) =>
      toReceiptEmail(await providerRequest("gmail", `${API}/${encodeURIComponent(id)}?format=full`, init, messageSchema)),
    ),
  );
}

export async function revokeGmail(refreshToken: string): Promise<void> {
  await fetch("https://oauth2.googleapis.com/revoke", {
    method: "POST",
    body: new URLSearchParams({ token: refreshToken }),
    signal: AbortSignal.timeout(10_000),
  });
}
