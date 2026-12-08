import { NextResponse, type NextRequest } from "next/server";
import { safeNextPath } from "@/lib/auth/config";
import { userClient } from "@/lib/auth/server";

/** Finishes email confirmation, password reset and Google sign-in. */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const client = await userClient();
  if (client && code) {
    const { error } = await client.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(safeNextPath(request.nextUrl.searchParams.get("next")), request.url));
  }
  return NextResponse.redirect(new URL("/login?error=link", request.url));
}
