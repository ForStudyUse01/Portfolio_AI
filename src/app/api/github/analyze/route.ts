import { z } from "zod";
import { aiStatus, getAI } from "@/lib/ai/providers";
import { ApiError, authedRoute } from "@/lib/api";
import { analyzeRepository } from "@/lib/github/analyze";
import { GitHubError } from "@/lib/github/app";
import { listInstallations, tokenFor } from "@/lib/github/service";
import { createSupabaseAdmin } from "@/lib/supabase/server";

/** Small batches keep each request within Worker subrequest limits and show real progress. */
export const POST = authedRoute(
  {
    body: z.object({ ids: z.array(z.uuid()).min(1).max(3), deep: z.boolean().default(false) }),
    limit: { name: "github-analyze", max: 40, windowSeconds: 600 },
  },
  async ({ db, user, body }) => {
    const admin = createSupabaseAdmin();
    if (!admin) throw new ApiError(503, "GitHub is not fully configured.");
    // Read through the user's client: RLS guarantees these rows are theirs.
    const { data: repos, error } = await db
      .from("github_repositories")
      .select("id, full_name, installation_ref, user_pinned")
      .in("id", body.ids)
      .eq("user_id", user.id);
    if (error) throw new Error(error.message);

    const installations = await listInstallations(user.id);
    const tokens = new Map<string, string>();
    const results: { id: string; ok: boolean; error?: string; summarizedBy?: string }[] = [];

    for (const row of repos) {
      try {
        const installation = installations.find((i) => i.id === row.installation_ref);
        if (!installation) throw new GitHubError(404, "This repository is no longer connected.");
        let token = tokens.get(installation.id);
        if (!token) tokens.set(installation.id, (token = await tokenFor(installation)));

        const { analysis, facts } = await analyzeRepository(row.full_name, token, {
          deep: body.deep,
          userPinned: row.user_pinned,
        });

        // The AI summary is optional; without a model the repository description stands.
        let summarizedBy: string | undefined;
        if (aiStatus().available) {
          try {
            const ai = getAI();
            const summary = await ai.github.summarize(facts);
            if (summary.purpose) {
              analysis.purpose = summary.purpose;
              summarizedBy = ai.name;
            }
          } catch (aiError) {
            console.warn("Repository summary skipped:", aiError instanceof Error ? aiError.message : "unknown");
          }
        }

        const saved = await admin
          .from("github_repositories")
          .update({ analysis, analyzed_at: new Date().toISOString() })
          .eq("id", row.id)
          .eq("user_id", user.id);
        if (saved.error) throw new Error(saved.error.message);
        results.push({ id: row.id, ok: true, summarizedBy });
      } catch (cause) {
        results.push({
          id: row.id,
          ok: false,
          error: cause instanceof GitHubError ? cause.message : "Analysis failed. Try again.",
        });
      }
    }
    return { results };
  },
);
