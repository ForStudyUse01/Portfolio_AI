/** Images uploaded to the built-in database. Public, like Supabase's `media` bucket. */
import { readFile } from "node:fs/promises";
import { isLocalDatabase } from "@/lib/env";
import { filePath } from "@/lib/local/client";

const TYPES: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp" };

export async function GET(_: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const name = (await params).path.join("/");
  const type = TYPES[name.split(".").pop() ?? ""];
  const file = isLocalDatabase() && type ? filePath("media", name) : null;
  const bytes = file ? await readFile(file).catch(() => null) : null;
  if (!bytes) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(bytes), {
    headers: { "Content-Type": type, "Cache-Control": "public, max-age=31536000, immutable" },
  });
}
