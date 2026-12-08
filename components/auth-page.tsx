import Link from "next/link";
import { Button } from "@/components/ui/button";
import { supabaseConfig } from "@/lib/auth/config";

/** Frame for every account page. Without Supabase it says so and points to the demo, instead of showing a dead form. */
export function AuthPage({ title, children }: { title: string; children: React.ReactNode }) {
  const available = supabaseConfig() !== null;
  return (
    <div className="mx-auto w-full max-w-md px-4 py-14 sm:py-20">
      <h1 className="mb-6 text-4xl font-semibold tracking-tight">{title}</h1>
      {available ? (
        <div className="space-y-5">{children}</div>
      ) : (
        <>
          <p className="text-muted-foreground">
            Accounts are not set up on this site. The demo has every core feature and keeps your trips in this browser.
          </p>
          <Button asChild className="mt-6">
            <Link href="/app">Open the demo</Link>
          </Button>
        </>
      )}
    </div>
  );
}
