import { CaseStudy } from "@/components/portfolio/CaseStudy";
import type { Metadata } from "next";
import Link from "next/link";
import { PortfolioView } from "@/components/portfolio/PortfolioView";
import { buildPublicSnapshot } from "@/lib/portfolio/publish";
import { requirePortfolio } from "@/lib/session";

export const metadata: Metadata = { title: "Preview", robots: { index: false } };

export default async function Preview({ searchParams }: { searchParams: Promise<{ project?: string }> }) {
  const { project } = await searchParams;
  const { draft } = await requirePortfolio();
  const doc = buildPublicSnapshot(draft.doc);
  if (project) return <CaseStudy doc={doc} id={project} back="/preview" />;
  return (
    <>
      <p className="on-dark bg-night px-4 py-2 text-center text-sm">
        Private preview of your saved draft. <Link href="/dashboard/editor" className="underline">Back to the editor</Link>
      </p>
      <PortfolioView caseBase="/preview?project=" doc={doc} as="main" />
    </>
  );
}
