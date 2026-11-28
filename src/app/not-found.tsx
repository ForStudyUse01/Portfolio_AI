import Link from "next/link";
import { Button } from "@/components/ui";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-md px-4 py-24 text-center">
      <h1 className="text-title font-semibold">Nothing at this address</h1>
      <p className="mt-2 text-muted">The page may have been unpublished, or the link has a typo.</p>
      <Button asChild className="mt-6">
        <Link href="/">Go to YourStory AI</Link>
      </Button>
    </main>
  );
}
