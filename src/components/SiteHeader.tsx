import Link from "next/link";
import { Button } from "@/components/ui";
import { isStaticPreview } from "@/lib/preview";
import { Logo } from "./Logo";

export function SiteHeader() {
  if (isStaticPreview) {
    return (
      <header className="border-b border-line">
        <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4" aria-label="Main">
          <Logo />
          <div className="flex items-center gap-1 sm:gap-3">
            <Link href="/templates" className="px-2 py-1 text-sm hover:underline">
              Templates
            </Link>
            <a href="https://github.com/ForStudyUse01/Portfolio_AI" className="px-2 py-1 text-sm hover:underline">
              Source
            </a>
          </div>
        </nav>
        <p className="border-t border-line bg-surface px-4 py-2 text-center text-sm">
          This is a preview of the public pages. Accounts, resume upload, GitHub import, AI editing and publishing are
          not available here.
        </p>
      </header>
    );
  }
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
