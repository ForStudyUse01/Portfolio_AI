import { z } from "zod";
import { ApiError, authedRoute } from "@/lib/api";
import { isLocalDatabase } from "@/lib/env";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import { VIDEO_BUCKET, VIDEO_BYTES, videoType } from "@/lib/video";

const limit = { name: "video", max: 12, windowSeconds: 600 };
export const POST = authedRoute({
  limit, maxBytes: 512,
  body: z.object({ size: z.number().int().positive().max(VIDEO_BYTES), type: z.enum(["video/mp4", "video/webm"]) }),
}, async ({ user, body }) => {
  if (isLocalDatabase()) return { local: true };
  const admin = createSupabaseAdmin();
  if (!admin) throw new ApiError(503, "Video storage is unavailable.");
  const path = user.id + "/" + crypto.randomUUID() + (body.type === "video/mp4" ? ".mp4" : ".webm");
  const bucket = admin.storage.from(VIDEO_BUCKET);
  const { data, error } = await bucket.createSignedUploadUrl(path);
  if (error) throw new ApiError(502, "Could not prepare the upload.");
  return { signedUrl: data.signedUrl, url: bucket.getPublicUrl(path).data.publicUrl };
});

// Local development has no remote object store. Keep the same ownership and size limits.
export const PUT = authedRoute({ limit: { ...limit, name: "video-local" } }, async ({ user, db, request }) => {
  if (!isLocalDatabase()) throw new ApiError(404, "Not found.");
  const size = Number(request.headers.get("content-length"));
  if (!size || size > VIDEO_BYTES) throw new ApiError(413, "Choose a video up to 25 MB.");
  const bytes = new Uint8Array(await request.arrayBuffer());
  const type = videoType(bytes);
  if (!type || bytes.length > VIDEO_BYTES) throw new ApiError(415, "Choose an MP4 or WebM file.");
  const path = user.id + "/" + crypto.randomUUID() + (type === "video/mp4" ? ".mp4" : ".webm");
  const { error } = await db.storage.from(VIDEO_BUCKET).upload(path, bytes, { contentType: type });
  if (error) throw new ApiError(502, "Video upload failed.");
  return { url: "/files/" + VIDEO_BUCKET + "/" + path };
});
