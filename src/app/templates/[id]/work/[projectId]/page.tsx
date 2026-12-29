import { notFound } from "next/navigation";
import { CaseStudy } from "@/components/portfolio/CaseStudy";
import { demoPortfolio, DEMO_CASE_TEMPLATES, hasDemoCase } from "@/lib/portfolio/demo";

export const metadata = { title: "Sample case study", robots: { index: false } };
export function generateStaticParams() {
  return [...DEMO_CASE_TEMPLATES.map(id => ({ id, projectId: "ledger" })), { id: "daylight", projectId: "orbit-lamp" }];
}

export default async function Page({ params }: { params: Promise<{ id: string; projectId: string }> }) {
  const { id, projectId } = await params;
  if (!hasDemoCase(id)) notFound();
  return <CaseStudy doc={demoPortfolio(id)} id={projectId} back={`/templates/${id}`} />;
}
