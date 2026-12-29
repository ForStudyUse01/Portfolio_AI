import { api } from "@/lib/client";
import { compressVideo, COMPRESSION_THRESHOLD, SOURCE_LIMIT } from "./compressVideo";
import { VIDEO_BYTES, videoType } from "@/lib/video";

export async function uploadVideo(file: File, progress: (n: number, phase: "upload" | "compress") => void, signal: AbortSignal): Promise<string> {
  if (file.size > SOURCE_LIMIT) throw new Error("Choose a source video up to 100 MB.");
  let type = videoType(new Uint8Array(await file.slice(0, 16).arrayBuffer()));
  if (!type || (file.type && type !== file.type)) throw new Error("Choose an MP4 or WebM video.");
  if (file.size > COMPRESSION_THRESHOLD) {
    progress(0, "compress");
    try { file = await compressVideo(file, n => progress(n, "compress"), signal); }
    catch { signal.throwIfAborted(); }
    if (file.size > VIDEO_BYTES) throw new Error("The video still exceeds 25 MB. Export a smaller clip and try again.");
    type = videoType(new Uint8Array(await file.slice(0, 16).arrayBuffer())) ?? type;
  }
  progress(0, "upload");
  const ticket = await api<{ local: true } | { local?: false; signedUrl: string; url: string }>("/api/videos", {
    body: { type, size: file.size },
  });
  signal.throwIfAborted();
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", ticket.local ? "/api/videos" : ticket.signedUrl);
    xhr.setRequestHeader("Content-Type", type);
    xhr.responseType = "json";
    xhr.upload.onprogress = e => { if (e.lengthComputable) progress(Math.round(e.loaded / e.total * 100), "upload"); };
    const abort = () => xhr.abort();
    signal.addEventListener("abort", abort, { once: true });
    xhr.onloadend = () => signal.removeEventListener("abort", abort);
    xhr.onabort = () => reject(new Error("Upload cancelled."));
    xhr.onerror = () => reject(new Error("Connection interrupted. Try the video upload again."));
    xhr.onload = () => {
      const url = ticket.local ? xhr.response?.url : ticket.url;
      if (xhr.status >= 200 && xhr.status < 300 && url) resolve(url);
      else reject(new Error("Video upload failed. Check the format and try again."));
    };
    xhr.send(file);
  });
}
