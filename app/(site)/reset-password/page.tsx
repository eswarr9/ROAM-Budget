import type { Metadata } from "next";
import { AuthForm } from "@/components/auth-form";
import { AuthPage } from "@/components/auth-page";
import { updatePassword } from "@/lib/auth/actions";

export const metadata: Metadata = { title: "Choose a new password" };

export default function ResetPasswordPage() {
  return (
    <AuthPage title="Choose a new password">
      <AuthForm action={updatePassword} submit="Save password" email={false} password="new" />
    </AuthPage>
  );
}
