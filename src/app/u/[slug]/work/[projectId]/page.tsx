import { notFound } from "next/navigation";
import { CaseStudy } from "@/components/portfolio/CaseStudy";
import { hasDatabase } from "@/lib/env";
import { slugProblem } from "@/lib/portfolio/publish";
import { loadPublished } from "@/lib/portfolio/repository";
import { createSupabaseAnon } from "@/lib/supabase/server";

export const metadata = { title: "Project case study", robots: { index: false } };

export default async function Page({ params }: { params: Promise<{ slug: string; projectId: string }> }) {
  const { slug, projectId } = await params;
  if (!hasDatabase() || slugProblem(slug)) notFound();
  const doc = await loadPublished(createSupabaseAnon(), slug);
  if (!doc) notFound();
  return <CaseStudy doc={doc} id={projectId} back={`/u/${slug}`} />;
}
