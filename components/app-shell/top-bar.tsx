"use client";

import { CreditCard, LogIn, LogOut, Map, Settings } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { signOut } from "@/lib/auth/actions";
import type { StorageMode } from "@/types";

export function TopBar({ mode, email, authAvailable }: { mode: StorageMode; email: string | null; authAvailable: boolean }) {
  const pathname = usePathname();
  const link = (href: string, label: string, Icon: typeof Map) => (
    <Button asChild variant="ghost" className="px-2.5 aria-[current=page]:bg-accent sm:px-3">
      <Link href={href} aria-current={pathname === href ? "page" : undefined}>
        <Icon aria-hidden="true" />
        <span className="max-sm:sr-only">{label}</span>
      </Link>
    </Button>
  );

  return (
    <header className="border-b bg-card print:hidden">
      {mode === "demo" && (
        <p className="bg-deep px-4 py-2 text-center text-sm text-deep-foreground">
          <strong className="font-semibold">Demo mode.</strong> Sample data, saved only in this browser.
        </p>
      )}
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:px-6">
        <Link href="/" aria-label="ROAM Budget home" className="flex rounded-md">
          <Logo className="max-[400px]:text-base" />
        </Link>
        <nav aria-label="Main" className="flex items-center gap-0.5 sm:gap-1">
          {link("/app", "Trips", Map)}
          {link("/app/card", "Card", CreditCard)}
          {link("/app/settings", "Settings", Settings)}
          <ThemeToggle />
          {mode === "cloud" ? (
            <form action={signOut}>
              <Button variant="ghost" className="px-2.5 sm:px-3" title={email ?? undefined}>
                <LogOut aria-hidden="true" />
                <span className="max-sm:sr-only">Sign out</span>
              </Button>
            </form>
          ) : (
            authAvailable && link("/login", "Sign in", LogIn)
          )}
        </nav>
      </div>
    </header>
  );
}
