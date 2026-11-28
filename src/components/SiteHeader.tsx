import Link from "next/link";
import { Button } from "@/components/ui";
import { Logo } from "./Logo";

export function SiteHeader() {
  return (
    <header className="border-b border-line">
      <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4" aria-label="Main">
        <Logo />
        <div className="flex items-center gap-1 sm:gap-3">
          <Link href="/templates" className="hidden px-2 py-1 text-sm hover:underline sm:block">
            Templates
          </Link>
          <Link href="/login" className="px-2 py-1 text-sm hover:underline">
            Log in
          </Link>
          <Button asChild size="sm">
            <Link href="/signup">Sign up</Link>
          </Button>
        </div>
      </nav>
    </header>
  );
}
