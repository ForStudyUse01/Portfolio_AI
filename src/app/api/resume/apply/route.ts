import { z } from "zod";
import { ApiError, authedRoute } from "@/lib/api";
import { addRevision, loadOrCreateDraft, saveDraft } from "@/lib/portfolio/repository";
import { applyExtraction } from "@/lib/resume/apply";
import { ResumeExtraction } from "@/lib/resume/schema";

/** Applies the facts the user reviewed (and possibly corrected), then deletes the file. */
export const POST = authedRoute(
  { body: z.object({ id: z.uuid(), extraction: ResumeExtraction }), limit: { name: "resume-apply", max: 10, windowSeconds: 300 } },
  async ({ db, user, body }) => {
    const { data: row } = await db
      .from("resume_files")
      .select("storage_path")
      .eq("id", body.id)
      .eq("user_id", user.id)
      .maybeSingle();
    if (!row) throw new ApiError(404, "Resume not found.");

    const draft = await loadOrCreateDraft(db, user.id);
    const doc = applyExtraction(draft.doc, body.extraction);
    await saveDraft(db, draft.portfolioId, draft.version, doc);
    await addRevision(db, user.id, draft.portfolioId, "Applied resume", doc);

    // The portfolio now holds the facts; the raw file and extraction are not kept.
    let storagePath = row.storage_path;
    if (storagePath) {
      const removed = await db.storage.from("resumes").remove([storagePath]);
      if (!removed.error) storagePath = null;
    }
    await db
      .from("resume_files")
      .update({ status: "applied", storage_path: storagePath, extraction: null })
      .eq("id", body.id)
      .eq("user_id", user.id);
    return { ok: true };
  },
);
