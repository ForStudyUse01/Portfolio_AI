import { z } from "zod";
import { ApiError, authedRoute } from "@/lib/api";
import { addRevision, getPublishState, loadOrCreateDraft, saveDraft, VersionConflict } from "@/lib/portfolio/repository";
import { PortfolioDoc } from "@/lib/portfolio/schema";

export const GET = authedRoute({}, async ({ db, user }) => ({
  draft: await loadOrCreateDraft(db, user.id, user.user_metadata?.full_name ?? ""),
  published: await getPublishState(db, user.id),
}));

export const PUT = authedRoute(
  {
    body: z.object({ doc: PortfolioDoc, version: z.number().int(), label: z.string().max(200).default("Saved draft") }),
    limit: { name: "save", max: 120, windowSeconds: 60 },
  },
  async ({ db, user, body }) => {
    const draft = await loadOrCreateDraft(db, user.id);
    try {
      const version = await saveDraft(db, draft.portfolioId, body.version, body.doc);
      await addRevision(db, user.id, draft.portfolioId, body.label, body.doc);
      return { version };
    } catch (error) {
      if (error instanceof VersionConflict) {
        throw new ApiError(409, "This portfolio changed in another tab. Reload to get the latest version.", "conflict");
      }
      throw error;
    }
  },
);
