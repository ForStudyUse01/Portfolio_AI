import { readFile } from "node:fs/promises";
import { isLocalDatabase } from "@/lib/env";
import { filePath } from "@/lib/local/client";
import { MODEL_BUCKET, MODEL_MIME } from "@/lib/model-file";

export async function GET(_: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const name = (await params).path.join("/");
  const file = isLocalDatabase() && name.endsWith(".glb") ? filePath(MODEL_BUCKET, name) : null;
  const bytes = file ? await readFile(file).catch(() => null) : null;
  if (!bytes) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(bytes), { headers: {
    "Content-Type": MODEL_MIME, "X-Content-Type-Options": "nosniff", "Cache-Control": "public, max-age=31536000, immutable",
  } });
}
