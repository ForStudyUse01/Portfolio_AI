import { readFile } from "node:fs/promises";
import { isLocalDatabase } from "@/lib/env";
import { filePath } from "@/lib/local/client";
import { VIDEO_BUCKET } from "@/lib/video";

export async function GET(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const name = (await params).path.join("/");
  const file = isLocalDatabase() && /\.(mp4|webm)$/.test(name) ? filePath(VIDEO_BUCKET, name) : null;
  const bytes = file ? await readFile(file).catch(() => null) : null;
  if (!bytes) return new Response(null, { status: 404 });
  const headers = new Headers({ "Content-Type": name.endsWith(".mp4") ? "video/mp4" : "video/webm", "Accept-Ranges": "bytes" });
  const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.get("range") ?? "");
  const start = Number(range?.[1] ?? 0);
  const end = Math.min(bytes.length - 1, Number(range?.[2] || bytes.length - 1));
  if (end < start) return new Response(null, { status: 416, headers: { "Content-Range": "bytes */" + bytes.length } });
  if (range) headers.set("Content-Range", `bytes ${start}-${end}/${bytes.length}`);
  headers.set("Content-Length", String(end - start + 1));
  return new Response(new Uint8Array(bytes.subarray(start, end + 1)), { headers, status: range ? 206 : 200 });
}
