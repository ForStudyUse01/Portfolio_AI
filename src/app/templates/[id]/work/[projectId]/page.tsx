import { notFound } from "next/navigation";
import { CaseStudy } from "@/components/portfolio/CaseStudy";
import { demoPortfolio } from "@/lib/portfolio/demo";

export const metadata = { title: "Ledgerline · Sample case study", robots: { index: false } };
export function generateStaticParams() {
  return ["signal", "pressbook"].map(id => ({ id, projectId: "ledger" }));
}

export default async function Page({ params }: { params: Promise<{ id: string; projectId: string }> }) {
  const { id, projectId } = await params;
  if (id !== "signal" && id !== "pressbook") notFound();
  return <CaseStudy doc={demoPortfolio(id)} id={projectId} back={`/templates/${id}`} />;
}
