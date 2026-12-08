"use client";

import { useActionState } from "react";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { AuthState } from "@/lib/auth/actions";

export function AuthForm({
  action,
  submit,
  email = true,
  password,
  next,
  initialError,
}: {
  action: (state: AuthState, form: FormData) => Promise<AuthState>;
  submit: string;
  email?: boolean;
  /** "new" asks the browser to suggest a password, "current" to fill a saved one. */
  password?: "new" | "current";
  next?: string;
  initialError?: string;
}) {
  const [state, formAction, pending] = useActionState(action, { error: initialError });
  if (state.message) {
    return (
      <p role="status" className="rounded-lg bg-accent p-4 text-accent-foreground">
        {state.message}
      </p>
    );
  }
  return (
    <form action={formAction} className="space-y-4">
      {next && <input type="hidden" name="next" value={next} />}
      {email && <FormField label="Email">{(c) => <Input {...c} name="email" type="email" autoComplete="email" required />}</FormField>}
      {password && (
        <FormField label={password === "new" ? "New password" : "Password"} hint={password === "new" ? "At least 10 characters." : undefined}>
          {(c) => (
            <Input
              {...c}
              name="password"
              type="password"
              required
              minLength={password === "new" ? 10 : undefined}
              autoComplete={password === "new" ? "new-password" : "current-password"}
            />
          )}
        </FormField>
      )}
      {state.error && (
        <p role="alert" className="text-destructive">
          {state.error}
        </p>
      )}
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "One moment…" : submit}
      </Button>
    </form>
  );
}

export function GoogleButton({ action }: { action: () => Promise<AuthState> }) {
  const [state, formAction, pending] = useActionState(() => action(), {} as AuthState);
  return (
    <form action={formAction}>
      <Button type="submit" variant="outline" className="w-full" disabled={pending}>
        Continue with Google
      </Button>
      {state.error && (
        <p role="alert" className="mt-2 text-destructive">
          {state.error}
        </p>
      )}
    </form>
  );
}
