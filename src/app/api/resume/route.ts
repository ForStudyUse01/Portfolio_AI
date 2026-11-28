import { z } from "zod";
import { ApiError, authedRoute } from "@/lib/api";
import { MAX_RESUME_BYTES, RESUME_TYPES, sniffResume } from "@/lib/files";

const COLUMNS = "id, file_name, size_bytes, status, error, extraction, created_at, updated_at";

export const GET = authedRoute({}, async ({ db, user }) => {
  const { data, error } = await db
    .from("resume_files")
    .select(COLUMNS)
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return { resume: data };
});

/** Upload (or replace) the resume. The file goes to a private bucket. */
export const POST = authedRoute({ limit: { name: "resume-upload", max: 10, windowSeconds: 900 } }, async ({ db, user, request }) => {
  if (Number(request.headers.get("content-length") ?? 0) > MAX_RESUME_BYTES + 100_000) {
    throw new ApiError(413, "Resumes must be 5 MB or smaller.");
  }
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) throw new ApiError(400, "Choose a PDF or DOCX file.");
  if (file.size > MAX_RESUME_BYTES) throw new ApiError(413, "Resumes must be 5 MB or smaller.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = sniffResume(bytes, file.name);
  if (!kind) throw new ApiError(415, "That is not a valid PDF or DOCX file.");

  const path = `${user.id}/${crypto.randomUUID()}.${kind}`;
  const upload = await db.storage.from("resumes").upload(path, bytes, { contentType: RESUME_TYPES[kind] });
  if (upload.error) throw new ApiError(502, "The file could not be stored. Try again.");

  // Replace: remove earlier files and records.
  const { data: previous } = await db.from("resume_files").select("id, storage_path").eq("user_id", user.id);
  const { data, error } = await db
    .from("resume_files")
    .insert({
      user_id: user.id,
      storage_path: path,
      file_name: file.name.slice(0, 255),
      mime_type: RESUME_TYPES[kind],
      size_bytes: bytes.length,
    })
    .select(COLUMNS)
    .single();
  if (error) {
    await db.storage.from("resumes").remove([path]);
    throw new Error(error.message);
  }
  if (previous?.length) {
    const paths = previous.flatMap((r) => (r.storage_path ? [r.storage_path] : []));
    if (paths.length) await db.storage.from("resumes").remove(paths);
    await db.from("resume_files").delete().in("id", previous.map((r) => r.id));
  }
  return { resume: data };
});

export const DELETE = authedRoute({ body: z.object({ id: z.uuid() }) }, async ({ db, user, body }) => {
  const { data } = await db.from("resume_files").select("storage_path").eq("id", body.id).eq("user_id", user.id).maybeSingle();
  if (!data) throw new ApiError(404, "Resume not found.");
  if (data.storage_path) {
    const removed = await db.storage.from("resumes").remove([data.storage_path]);
    if (removed.error) throw new ApiError(502, "The file could not be removed. Try again.");
  }
  await db.from("resume_files").delete().eq("id", body.id).eq("user_id", user.id);
  return { ok: true };
});
