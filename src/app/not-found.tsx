import Link from "next/link";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-4 py-16 text-center">
      <div className="mb-10">
        <Logo />
      </div>
      <h1 className="title-type text-title">Nothing at this address</h1>
      <p className="mt-2 text-muted">The page may have been unpublished, or the link has a typo.</p>
      <Button asChild className="mt-6">
        <Link href="/">Go to YourStory AI</Link>
      </Button>
    </main>
  );
}
