import type { Metadata } from "next";
import { aiStatus } from "@/lib/ai/providers";
import { ResumeExtraction } from "@/lib/resume/schema";
import { requireUser } from "@/lib/session";
import { ResumeFlow } from "./ResumeFlow";

export const metadata: Metadata = { title: "Resume" };

export default async function Resume() {
  const { db, user } = await requireUser();
  const { data } = await db
    .from("resume_files")
    .select("id, file_name, status, error, extraction")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const extraction = data?.extraction ? ResumeExtraction.safeParse(data.extraction) : null;
  const ai = aiStatus();

  return (
    <ResumeFlow
      initial={
        data
          ? { id: data.id, fileName: data.file_name, status: data.status, error: data.error, extraction: extraction?.success ? extraction.data : null }
          : null
      }
      aiAvailable={ai.available}
      aiNote={ai.provider === "mock" || !ai.available ? ai.detail : null}
    />
  );
}
