import { z } from "zod";
import { ApiError, authedRoute } from "@/lib/api";
import { githubConfig } from "@/lib/env";
import { callGitHub } from "@/lib/github/route-errors";
import { needsReverification, refreshOwnRepositories, type InstallationRow } from "@/lib/github/service";
import { createSupabaseAdmin } from "@/lib/supabase/server";

export const GET = authedRoute({}, async ({ db, user }) => {
  const config = githubConfig();
  const [installations, repositories] = await Promise.all([
    db.from("github_installations").select("*").eq("user_id", user.id),
    db.from("github_repositories").select("*").eq("user_id", user.id).order("pushed_at", { ascending: false }),
  ]);
  if (installations.error) throw new Error(installations.error.message);
  if (repositories.error) throw new Error(repositories.error.message);
  return {
    configured: config.configured,
    installations: (installations.data as InstallationRow[]).map((i) => ({
      id: i.id,
      account: i.account_login,
      type: i.account_type,
      selection: i.repository_selection,
      status: i.status,
      stale: needsReverification(i),
    })),
    repositories: repositories.data,
  };
});

export const POST = authedRoute(
  { body: z.object({}), limit: { name: "github-refresh", max: 6, windowSeconds: 600 } },
  async ({ user }) => {
    await callGitHub(() => refreshOwnRepositories(user.id));
    return { ok: true };
  },
);

export const PATCH = authedRoute(
  { body: z.object({ id: z.uuid(), pinned: z.boolean() }) },
  async ({ user, body }) => {
    const admin = createSupabaseAdmin();
    if (!admin) throw new ApiError(503, "GitHub is not fully configured.");
    const { error } = await admin
      .from("github_repositories")
      .update({ user_pinned: body.pinned })
      .eq("id", body.id)
      .eq("user_id", user.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  },
);
