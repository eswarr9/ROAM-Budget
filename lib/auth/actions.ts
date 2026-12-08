"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { siteUrl } from "@/lib/site";
import { safeNextPath } from "./config";
import { currentUser, userClient } from "./server";

export interface AuthState {
  error?: string;
  message?: string;
}

const NOT_CONFIGURED: AuthState = { error: "Accounts are not set up on this deployment. Demo mode works without one." };
const email = z.email("Enter a valid email address").max(254);
const password = z.string().min(10, "Use at least 10 characters").max(72, "Use at most 72 characters");

const callback = (next: string) => `${siteUrl()}/auth/callback?next=${encodeURIComponent(next)}`;

export async function signIn(_: AuthState, form: FormData): Promise<AuthState> {
  const client = await userClient();
  if (!client) return NOT_CONFIGURED;
  const parsed = z.object({ email, password: z.string().min(1, "Enter your password").max(200) }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { error } = await client.auth.signInWithPassword(parsed.data);
  if (error) return { error: "That email and password do not match an account, or the email is not confirmed yet." };
  redirect(safeNextPath(form.get("next")?.toString()));
}

export async function signUp(_: AuthState, form: FormData): Promise<AuthState> {
  const client = await userClient();
  if (!client) return NOT_CONFIGURED;
  const parsed = z.object({ email, password }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { data, error } = await client.auth.signUp({ ...parsed.data, options: { emailRedirectTo: callback("/app") } });
  if (error) return { error: "The account could not be created. Check the details or try again later." };
  if (data.session) redirect("/app");
  return { message: "Check your email for a link to confirm your account." };
}

export async function signInWithGoogle(): Promise<AuthState> {
  const client = await userClient();
  if (!client) return NOT_CONFIGURED;
  const { data, error } = await client.auth.signInWithOAuth({ provider: "google", options: { redirectTo: callback("/app") } });
  if (error || !data.url) return { error: "Google sign-in is not available right now." };
  redirect(data.url);
}

export async function requestPasswordReset(_: AuthState, form: FormData): Promise<AuthState> {
  const client = await userClient();
  if (!client) return NOT_CONFIGURED;
  const parsed = email.safeParse(form.get("email"));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  await client.auth.resetPasswordForEmail(parsed.data, { redirectTo: callback("/reset-password") });
  // The same answer either way, so this form cannot reveal who has an account.
  return { message: "If that address has an account, a reset link is on its way." };
}

export async function updatePassword(_: AuthState, form: FormData): Promise<AuthState> {
  const client = await userClient();
  if (!client) return NOT_CONFIGURED;
  if (!(await currentUser())) return { error: "This reset link has expired. Request a new one." };
  const parsed = password.safeParse(form.get("password"));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { error } = await client.auth.updateUser({ password: parsed.data });
  if (error) return { error: "The password could not be changed. Choose a different one or request a new link." };
  redirect("/app");
}

export async function signOut(): Promise<void> {
  const client = await userClient();
  await client?.auth.signOut();
  redirect("/");
}
