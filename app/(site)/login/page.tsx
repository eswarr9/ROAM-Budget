import type { Metadata } from "next";
import Link from "next/link";
import { AuthForm, GoogleButton } from "@/components/auth-form";
import { AuthPage } from "@/components/auth-page";
import { signIn, signInWithGoogle } from "@/lib/auth/actions";
import { safeNextPath } from "@/lib/auth/config";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { next, error } = await searchParams;
  return (
    <AuthPage title="Sign in">
      {process.env.NEXT_PUBLIC_GOOGLE_SIGN_IN === "true" && <GoogleButton action={signInWithGoogle} />}
      <AuthForm
        action={signIn}
        submit="Sign in"
        password="current"
        next={typeof next === "string" ? safeNextPath(next) : undefined}
        initialError={error ? "That link has expired or was already used. Sign in, or request a new one." : undefined}
      />
      <p className="flex justify-between gap-4">
        <Link href="/signup" className="underline underline-offset-4">Create an account</Link>
        <Link href="/forgot-password" className="underline underline-offset-4">Forgot password?</Link>
      </p>
    </AuthPage>
  );
}
