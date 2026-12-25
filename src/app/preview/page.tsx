import type { Metadata } from "next";
import Link from "next/link";
import { PortfolioView } from "@/components/portfolio/PortfolioView";
import { buildPublicSnapshot } from "@/lib/portfolio/publish";
import { requirePortfolio } from "@/lib/session";

export const metadata: Metadata = { title: "Preview", robots: { index: false } };

export default async function Preview() {
  const { draft } = await requirePortfolio();
  return (
    <>
      <p className="on-dark bg-night px-4 py-2 text-center text-sm">
        Private preview of your saved draft. <Link href="/dashboard/editor" className="underline">Back to the editor</Link>
      </p>
      <PortfolioView doc={buildPublicSnapshot(draft.doc)} as="main" />
    </>
  );
}
