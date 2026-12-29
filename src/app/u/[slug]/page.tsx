import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { PortfolioView } from "@/components/portfolio/PortfolioView";
import { hasDatabase } from "@/lib/env";
import { loadPublished } from "@/lib/portfolio/repository";
import { slugProblem } from "@/lib/portfolio/publish";
import { createSupabaseAnon } from "@/lib/supabase/server";

/** Recruiter view. Anonymous read of the sanitised snapshot, no session, no editor code. */
const load = cache(async (slug: string) => {
  if (!hasDatabase() || slugProblem(slug)) return null;
  return loadPublished(createSupabaseAnon(), slug);
});

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const doc = await load((await params).slug);
  return doc
    ? { title: { absolute: doc.profile.name }, description: doc.profile.headline, robots: { index: false } }
    : { title: "Portfolio not found" };
}

export default async function PublicPortfolio({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const doc = await load(slug);
  if (!doc) notFound();
  return (
    <div className="min-h-screen">
      <PortfolioView caseBase={`/u/${slug}/work/`} doc={doc} as="main" />
    </div>
  );
}
