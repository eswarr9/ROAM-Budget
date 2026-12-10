import Link from "next/link";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { supabaseConfig } from "@/lib/auth/config";

export function SiteHeader() {
  return (
    <header className="mx-auto flex h-20 w-full max-w-7xl items-center justify-between gap-3 px-4 sm:px-8">
      <Link href="/" aria-label="ROAM Budget home" className="flex rounded-md">
        <Logo />
      </Link>
      <nav aria-label="Main" className="flex items-center gap-1">
        <Button asChild variant="ghost" className="max-md:hidden">
          <Link href="/#features">Features</Link>
        </Button>
        <Button asChild variant="ghost" className="max-md:hidden">
          <Link href="/card">Card</Link>
        </Button>
        <Button asChild variant="ghost" className="max-md:hidden">
          <Link href="/pricing">Pricing</Link>
        </Button>
        <ThemeToggle />
        {supabaseConfig() && (
          <Button asChild variant="ghost" className="max-md:hidden">
            <Link href="/login">Sign in</Link>
          </Button>
        )}
        <Button asChild className="ml-1">
          <Link href="/app">Open demo</Link>
        </Button>
      </nav>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-8 gap-y-4 px-4 py-10 sm:px-8">
        <div>
          <Logo />
          <p className="mt-2 text-muted-foreground">Every Expense. One Place.</p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2">
          {[
            ["/#features", "Features"],
            ["/card", "ROAM Card"],
            ["/pricing", "Pricing"],
            ["/privacy", "Privacy"],
            ["/app", "Demo"],
            ...(supabaseConfig() ? [["/login", "Sign in"]] : []),
          ].map(([href, label]) => (
            <Link key={href} href={href} className="py-1 underline-offset-4 hover:underline">
              {label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
