import Link from "next/link";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-start justify-center gap-5 px-6">
      <Logo />
      <h1 className="text-4xl font-semibold tracking-tight">This page does not exist</h1>
      <p className="text-muted-foreground">The address may be mistyped, or the page has moved.</p>
      <div className="flex gap-2">
        <Button asChild><Link href="/app">Go to your trips</Link></Button>
        <Button asChild variant="outline"><Link href="/">Home</Link></Button>
      </div>
    </main>
  );
}
