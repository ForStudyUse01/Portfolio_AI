import { createClient } from "@supabase/supabase-js";
import { hasDatabase, isLocalDatabase, publicEnv } from "@/lib/env";

export const dynamic = "force-dynamic";

/**
 * One small public read, run daily by the host's scheduler (see vercel.json), so
 * that a free Supabase project is not paused for inactivity. It reads only the
 * template list, which anyone may read, and writes nothing.
 */
export async function GET() {
  // The built-in database is a local file; there is no project to keep awake.
  if (isLocalDatabase()) return Response.json({ ok: true });
  if (!hasDatabase()) return Response.json({ ok: false }, { status: 503 });
  const supabase = createClient(publicEnv.supabaseUrl, publicEnv.supabaseAnonKey, { auth: { persistSession: false } });
  const { error } = await supabase.from("portfolio_templates").select("id").limit(1);
  return Response.json({ ok: !error }, { status: error ? 503 : 200, headers: { "Cache-Control": "no-store" } });
}
