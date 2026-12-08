/** Supabase settings, or null when this deployment runs in demo mode only. */
export function supabaseConfig(): { url: string; key: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  return url && key && URL.canParse(url) ? { url, key } : null;
}

/** Only same-site paths may follow a sign-in, so a crafted link cannot send users elsewhere. */
export function safeNextPath(value: string | null | undefined): string {
  if (!value || !value.startsWith("/") || /[\\\u0000-\u001f]/.test(value)) return "/app";
  const base = "http://internal.invalid";
  const url = URL.canParse(value, base) ? new URL(value, base) : null;
  return url?.origin === base && !url.pathname.startsWith("//") ? url.pathname + url.search : "/app";
}
