import { api } from "@/lib/client";
import { VIDEO_BYTES, videoType } from "@/lib/video";

export async function uploadVideo(file: File, progress: (n: number) => void, signal: AbortSignal): Promise<string> {
  if (file.size > VIDEO_BYTES) throw new Error("Videos must be 25 MB or smaller.");
  const type = videoType(new Uint8Array(await file.slice(0, 16).arrayBuffer()));
  if (!type || (file.type && type !== file.type)) throw new Error("Choose an MP4 or WebM video.");
  const ticket = await api<{ local: true } | { local?: false; signedUrl: string; url: string }>("/api/videos", {
    body: { type, size: file.size },
  });
  signal.throwIfAborted();
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", ticket.local ? "/api/videos" : ticket.signedUrl);
    xhr.setRequestHeader("Content-Type", type);
    xhr.responseType = "json";
    xhr.upload.onprogress = e => { if (e.lengthComputable) progress(Math.round(e.loaded / e.total * 100)); };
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
