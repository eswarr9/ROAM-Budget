import type { Metadata } from "next";
import { AuthForm } from "@/components/auth-form";
import { AuthPage } from "@/components/auth-page";
import { requestPasswordReset } from "@/lib/auth/actions";

export const metadata: Metadata = { title: "Reset your password" };

export default function ForgotPasswordPage() {
  return (
    <AuthPage title="Reset your password">
      <AuthForm action={requestPasswordReset} submit="Email me a reset link" />
    </AuthPage>
  );
}
