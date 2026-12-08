import type { Metadata } from "next";
import Link from "next/link";
import { AuthForm, GoogleButton } from "@/components/auth-form";
import { AuthPage } from "@/components/auth-page";
import { signInWithGoogle, signUp } from "@/lib/auth/actions";

export const metadata: Metadata = { title: "Create an account" };

export default function SignupPage() {
  return (
    <AuthPage title="Create an account">
      {process.env.NEXT_PUBLIC_GOOGLE_SIGN_IN === "true" && <GoogleButton action={signInWithGoogle} />}
      <AuthForm action={signUp} submit="Create account" password="new" />
      <p className="text-muted-foreground">
        Your account starts empty. Trips in the demo stay in this browser. See{" "}
        <Link href="/privacy" className="underline underline-offset-4">how data is handled</Link>.
      </p>
      <p>
        <Link href="/login" className="underline underline-offset-4">I already have an account</Link>
      </p>
    </AuthPage>
  );
}
