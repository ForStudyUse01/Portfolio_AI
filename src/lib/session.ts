import "server-only";
import { redirect } from "next/navigation";
import { aiStatus } from "@/lib/ai/providers";
import { isSupabaseConfigured } from "@/lib/env";
import { getPublishState, loadOrCreateDraft } from "@/lib/portfolio/repository";
import { createSupabaseServer } from "@/lib/supabase/server";

/** Server-side authorisation for every private page (middleware is only the first gate). */
export async function requireUser() {
  if (!isSupabaseConfigured()) redirect("/setup");
  const db = await createSupabaseServer();
  const { data } = await db.auth.getUser();
  if (!data.user) redirect("/login");
  return { db, user: data.user };
}

export async function requirePortfolio() {
  const { db, user } = await requireUser();
  const [draft, published] = await Promise.all([
    loadOrCreateDraft(db, user.id, user.user_metadata?.full_name ?? ""),
    getPublishState(db, user.id),
  ]);
  return { db, user, draft, published };
}

export function editorAiNote(): string | null {
  const status = aiStatus();
  if (!status.available) return "unavailable";
  return status.provider === "mock" ? status.detail : null;
}
