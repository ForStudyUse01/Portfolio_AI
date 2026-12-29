import { z } from "zod";
import { ApiError, authedRoute } from "@/lib/api";
import { isLocalDatabase } from "@/lib/env";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import { MODEL_BUCKET, MODEL_BYTES, MODEL_MIME, checkModel } from "@/lib/model-file";
import { readBoundedBody } from "@/lib/security/body";

export const POST = authedRoute({
  limit: { name: "model-ticket", max: 12, windowSeconds: 600 },
  body: z.object({ size: z.number().int().positive().max(MODEL_BYTES) }),
  maxBytes: 512,
}, async ({ user }) => {
  if (isLocalDatabase()) return { local: true };
  const admin = createSupabaseAdmin();
  if (!admin) throw new ApiError(503, "Model storage is unavailable.");
  const path = user.id + "/" + crypto.randomUUID() + ".glb";
  const bucket = admin.storage.from(MODEL_BUCKET);
  const { data, error } = await bucket.createSignedUploadUrl(path);
  if (error) throw new ApiError(502, "Could not prepare the model upload.");
  return { signedUrl: data.signedUrl, url: bucket.getPublicUrl(path).data.publicUrl };
});

export const PUT = authedRoute({ limit: { name: "model-local", max: 12, windowSeconds: 600 } },
  async ({ user, db, request }) => {
    if (!isLocalDatabase()) throw new ApiError(404, "Not found.");
    const bytes = await readBoundedBody(request, MODEL_BYTES);
    if (!bytes) throw new ApiError(413, "Choose a GLB model up to 15 MB.");
    try { checkModel(bytes.buffer); }
    catch (error) { throw new ApiError(415, error instanceof Error ? error.message : "Choose a valid GLB."); }
    const path = user.id + "/" + crypto.randomUUID() + ".glb";
    const { error } = await db.storage.from(MODEL_BUCKET).upload(path, bytes, { contentType: MODEL_MIME });
    if (error) throw new ApiError(502, "The model upload failed.");
    return { url: "/files/" + MODEL_BUCKET + "/" + path };
  });
