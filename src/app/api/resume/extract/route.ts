import { z } from "zod";
import { aiStatus, getAI } from "@/lib/ai/providers";
import { callAI } from "@/lib/ai/route-errors";
import { ApiError, authedRoute } from "@/lib/api";
import { groundExtraction } from "@/lib/resume/grounding";
import { heuristicExtract } from "@/lib/resume/heuristic";
import { extractResumeText, UnreadableResume } from "@/lib/resume/text";

export const POST = authedRoute(
  { body: z.object({ id: z.uuid() }), limit: { name: "resume-extract", max: 10, windowSeconds: 900 } },
  async ({ db, user, body }) => {
    const { data: row } = await db
      .from("resume_files")
      .select("storage_path, file_name")
      .eq("id", body.id)
      .eq("user_id", user.id)
      .maybeSingle();
    if (!row?.storage_path) throw new ApiError(404, "Upload the resume again; the file is no longer stored.");

    const update = (values: Record<string, unknown>) =>
      db.from("resume_files").update(values).eq("id", body.id).eq("user_id", user.id);
    await update({ status: "processing", error: null });

    try {
      const file = await db.storage.from("resumes").download(row.storage_path);
      if (file.error) throw new ApiError(502, "The stored file could not be read. Try again.");
      const bytes = new Uint8Array(await file.data.arrayBuffer());
      const text = await extractResumeText(bytes, row.storage_path.endsWith(".pdf") ? "pdf" : "docx");

      // Without a model the rule-based reader is used: it only copies text from the resume.
      const ai = aiStatus().available ? await callAI(async () => getAI()) : null;
      const extraction = groundExtraction(ai ? await callAI(() => ai.resume.extract(text)) : heuristicExtract(text), text);
      const { error } = await update({ status: "review", extraction });
      if (error) throw new Error(error.message);
      return { extraction, provider: ai?.name ?? "rules" };
    } catch (error) {
      const reason =
        error instanceof UnreadableResume || error instanceof ApiError ? error.message : "Processing failed. Try again.";
      await update({ status: "failed", error: reason });
      if (error instanceof UnreadableResume) throw new ApiError(422, error.message, "unreadable");
      throw error;
    }
  },
);
