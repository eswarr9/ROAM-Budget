"use client";

import { Button } from "@/components/ui/button";

export default function ErrorPage() {
  return (
    <main className="mx-auto flex min-h-[70dvh] max-w-xl flex-col items-start justify-center gap-5 px-6">
      <h1 className="text-4xl font-semibold tracking-tight">Something went wrong</h1>
      <p className="text-muted-foreground">The page could not be shown. Your saved trips have not been changed.</p>
      <Button onClick={() => window.location.reload()}>Reload the page</Button>
    </main>
  );
}
