import { ApiError, authedRoute } from "@/lib/api";
import { MAX_IMAGE_BYTES, sniffImage } from "@/lib/files";

/** Profile and project images. Type is decided by the bytes, never by the filename. */
export const POST = authedRoute({ limit: { name: "media", max: 20, windowSeconds: 600 } }, async ({ db, user, request }) => {
  if (Number(request.headers.get("content-length") ?? 0) > MAX_IMAGE_BYTES + 100_000) {
    throw new ApiError(413, "Images must be 2 MB or smaller.");
  }
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) throw new ApiError(400, "Choose an image to upload.");
  if (file.size > MAX_IMAGE_BYTES) throw new ApiError(413, "Images must be 2 MB or smaller.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = sniffImage(bytes);
  if (!kind) throw new ApiError(415, "Use a PNG, JPEG or WebP image.");

  const path = `${user.id}/${crypto.randomUUID()}.${kind.ext}`;
  const { error } = await db.storage.from("media").upload(path, bytes, { contentType: kind.mime });
  if (error) throw new ApiError(502, "The image could not be stored. Try again.");
  return { url: db.storage.from("media").getPublicUrl(path).data.publicUrl };
});
