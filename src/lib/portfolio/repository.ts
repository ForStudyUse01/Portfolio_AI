import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { emptyPortfolio } from "./defaults";
import { buildPublicSnapshot } from "./publish";
import { PortfolioDoc } from "./schema";

export interface Draft {
  portfolioId: string;
  version: number;
  updatedAt: string;
  doc: PortfolioDoc;
}

export interface PublishState {
  slug: string;
  isPublic: boolean;
  publishedAt: string;
}

function fail(context: string, error: { message: string } | null) {
  if (error) throw new Error(`${context}: ${error.message}`);
}

export async function loadDraft(db: SupabaseClient, userId: string): Promise<Draft | null> {
  // The signal stops Next.js answering the read after a create with the empty result from before it.
  const { data: row, error } = await db
    .from("portfolios")
    .select("*")
    .eq("user_id", userId)
    .abortSignal(new AbortController().signal)
    .maybeSingle();
  fail("load portfolio", error);
  if (!row) return null;

  const [sections, projects] = await Promise.all([
    db.from("portfolio_sections").select("*").eq("portfolio_id", row.id).order("position"),
    db.from("portfolio_projects").select("data").eq("portfolio_id", row.id).order("position"),
  ]);
  fail("load sections", sections.error);
  fail("load projects", projects.error);

  const doc = PortfolioDoc.parse({
    schemaVersion: 1,
    templateId: row.template_id,
    theme: row.theme,
    profile: row.profile,
    experience: row.experience,
    education: row.education,
    skills: row.skills,
    certifications: row.certifications,
    achievements: row.achievements,
    styles: row.styles,
    sections: (sections.data ?? []).map((s) => ({
      id: s.section_id,
      type: s.type,
      title: s.title,
      visible: s.visible,
      body: s.body,
    })),
    projects: (projects.data ?? []).map((p) => p.data),
  });
  return { portfolioId: row.id, version: row.version, updatedAt: row.updated_at, doc };
}

export async function loadOrCreateDraft(db: SupabaseClient, userId: string, name = ""): Promise<Draft> {
  const existing = await loadDraft(db, userId);
  if (existing) return existing;

  const doc = emptyPortfolio(name);
  const { data, error } = await db
    .from("portfolios")
    .insert({ user_id: userId, template_id: doc.templateId, theme: doc.theme, profile: doc.profile })
    .select("id, version")
    .single();
  // 23505: another request created it first.
  if (error && error.code !== "23505") fail("create portfolio", error);
  if (data) await saveDraft(db, data.id, data.version, doc);
  const created = await loadDraft(db, userId);
  if (!created) throw new Error("Could not create the portfolio.");
  return created;
}

export class VersionConflict extends Error {}

export async function saveDraft(
  db: SupabaseClient,
  portfolioId: string,
  expectedVersion: number,
  doc: PortfolioDoc,
): Promise<number> {
  const { data, error } = await db.rpc("save_portfolio_draft", {
    p_portfolio_id: portfolioId,
    p_expected_version: expectedVersion,
    p_doc: PortfolioDoc.parse(doc),
  });
  if (error?.message.includes("version_conflict")) throw new VersionConflict();
  fail("save draft", error);
  return data as number;
}

export async function addRevision(
  db: SupabaseClient,
  userId: string,
  portfolioId: string,
  label: string,
  doc: PortfolioDoc,
) {
  const { error } = await db
    .from("portfolio_revisions")
    .insert({ user_id: userId, portfolio_id: portfolioId, label: label.slice(0, 200), doc });
  fail("save revision", error);
  // Keep the 50 most recent.
  const { data: old } = await db
    .from("portfolio_revisions")
    .select("id")
    .eq("portfolio_id", portfolioId)
    .order("created_at", { ascending: false })
    .range(50, 150);
  if (old?.length) {
    await db
      .from("portfolio_revisions")
      .delete()
      .in(
        "id",
        old.map((r) => r.id),
      );
  }
}

export async function getPublishState(db: SupabaseClient, userId: string): Promise<PublishState | null> {
  const { data, error } = await db
    .from("published_portfolios")
    .select("slug, is_public, published_at")
    .eq("user_id", userId)
    .maybeSingle();
  fail("publish state", error);
  return data ? { slug: data.slug, isPublic: data.is_public, publishedAt: data.published_at } : null;
}

export async function publish(db: SupabaseClient, userId: string, draft: Draft, slug: string) {
  const { error } = await db.from("published_portfolios").upsert(
    {
      portfolio_id: draft.portfolioId,
      user_id: userId,
      slug,
      snapshot: buildPublicSnapshot(draft.doc),
      is_public: true,
      published_at: new Date().toISOString(),
    },
    { onConflict: "portfolio_id" },
  );
  if (error?.code === "23505") return { ok: false as const, reason: "That address is already taken." };
  fail("publish", error);
  return { ok: true as const };
}

/** Anonymous read used by the public page. */
export async function loadPublished(anon: SupabaseClient, slug: string): Promise<PortfolioDoc | null> {
  const { data, error } = await anon.rpc("get_published_portfolio", { p_slug: slug });
  // An outage or a missing migration must not look like "no such portfolio".
  fail("public portfolio", error);
  if (!data) return null;
  const parsed = PortfolioDoc.safeParse(data);
  return parsed.success ? parsed.data : null;
}
