import { z } from "zod";
import { ApiError, authedRoute } from "@/lib/api";
import { addRepositories, type RepoRecord } from "@/lib/github/to-project";
import { addRevision, loadOrCreateDraft, saveDraft } from "@/lib/portfolio/repository";

export const POST = authedRoute(
  { body: z.object({ ids: z.array(z.uuid()).min(1).max(20) }), limit: { name: "github-add", max: 20, windowSeconds: 300 } },
  async ({ db, user, body }) => {
    const { data, error } = await db
      .from("github_repositories")
      .select("repo_id, full_name, is_private, description, html_url, analysis")
      .in("id", body.ids)
      .eq("user_id", user.id);
    if (error) throw new Error(error.message);
    if (!data.length) throw new ApiError(404, "Those repositories were not found.");

    const draft = await loadOrCreateDraft(db, user.id);
    const records = data.map((r) => ({ ...r, repo_id: Number(r.repo_id) })) as RepoRecord[];
    const { doc, added } = addRepositories(draft.doc, records);
    if (added) {
      await saveDraft(db, draft.portfolioId, draft.version, doc);
      await addRevision(db, user.id, draft.portfolioId, `Added ${added} GitHub project(s)`, doc);
    }
    return { added };
  },
);
