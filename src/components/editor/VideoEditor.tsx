"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { VideoAnnotations } from "./VideoAnnotations";
import { VideoTrimEditor } from "./VideoTrimEditor";
import type { Clip } from "@/lib/portfolio/clips";
import { message } from "@/lib/client";
import { MAX_IMAGE_BYTES } from "@/lib/files";
import type { EditorBackend } from "./backend";

async function frame(video: HTMLVideoElement) {
  if (!video.videoWidth || video.readyState < 2) throw new Error("Play or seek the video before choosing a frame.");
  video.pause();
  const scale = Math.min(1, 1440 / Math.max(video.videoWidth, video.videoHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(video.videoWidth * scale);
  canvas.height = Math.round(video.videoHeight * scale);
  canvas.getContext("2d")!.drawImage(video, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/jpeg", .88));
  if (!blob) throw new Error("Could not capture this frame. Upload an image instead.");
  return new File([blob], "poster.jpg", { type: "image/jpeg" });
}

export function VideoEditor({ backend, clips, onChange, background = false }: {
  backend: EditorBackend; clips: Clip[]; onChange: (clips: Clip[]) => void; background?: boolean;
}) {
  const [progress, setProgress] = useState<number | null>(null);
  const [phase, setPhase] = useState<"upload" | "compress">("upload");
  const [posterBusy, setPosterBusy] = useState(false);
  const controller = useRef<AbortController | null>(null);
  const latest = useRef({ clips, onChange });
  useLayoutEffect(() => { latest.current = { clips, onChange }; });
  useLayoutEffect(() => () => controller.current?.abort(), []);
  const busy = progress !== null || posterBusy;
  const limit = background ? 1 : 6;
  async function upload(files: File[]) {
    if (!files.length) return;
    if (files.length > limit - (background ? 0 : clips.length)) return void toast.error("Choose fewer videos. A project can hold six.");
    const task = new AbortController();
    controller.current = task;
    const added: Clip[] = [];
    setProgress(0);
    try {
      for (const file of files) {
        const url = await backend.uploadVideo(file, (percent, stage) => {
          setPhase(stage);
          setProgress(percent);
        }, task.signal);
        added.push({ url, title: "", poster: "" });
      }
    } catch (error) {
      toast.error(message(error));
    } finally {
      const current = latest.current;
      if (added.length && !task.signal.aborted) {
        const next = background ? added : current.clips.concat(added);
        if (next.length <= limit) {
          current.onChange(next);
          toast.success(added.length === 1 ? "Video added" : added.length + " videos added");
        }
      }
      setProgress(null);
    }
  }

  async function poster(url: string, source: File | HTMLVideoElement) {
    const task = new AbortController();
    controller.current = task;
    setPosterBusy(true);
    try {
      const file = source instanceof File ? source : await frame(source);
      if (file.size > MAX_IMAGE_BYTES) throw new Error("Use an image up to 2 MB.");
      const uploaded = await backend.uploadImage(file);
      const current = latest.current;
      if (!task.signal.aborted) current.onChange(current.clips.map(c => c.url === url ? { ...c, poster: uploaded } : c));
    } catch (error) {
      toast.error(message(error));
    } finally { setPosterBusy(false); }
  }
  return (
    <div className="space-y-3 text-sm">
      <p className="text-xs text-muted">MP4 or WebM. Files above 8 MB are compressed when supported, with a 100 MB source limit and a 25 MB upload limit. Anyone with a file link can view it. Removing a clip from the page does not delete the file.</p>
      {(background || clips.length < limit) && (
        <label className="block font-medium">
          {background ? "Upload background video" : `Upload project videos (${clips.length}/6)`}
          <input className="mt-1 block w-full min-w-0" type="file" accept="video/mp4,video/webm" multiple={!background} disabled={busy}
            onChange={e => { const files = Array.from(e.target.files ?? []); e.target.value = ""; void upload(files); }} />
        </label>
      )}
      {progress !== null && <div role="status">
        <progress max="100" value={progress} className="w-full" />
        {phase === "compress" ? "Compressing" : "Uploading"} {progress}% <button type="button" className="underline" onClick={() => controller.current?.abort()}>Cancel</button>
      </div>}
      {posterBusy && <p role="status">Saving thumbnail…</p>}
      {clips.map((clip, i) => (
        <fieldset key={clip.url} disabled={busy} className="min-w-0 space-y-2 border-t border-line pt-2">
          <legend>{background ? "Background" : i ? "Clip " + (i + 1) : "Lead preview"}</legend>
          <video className="aspect-video w-full bg-black" src={clip.url} poster={clip.poster || undefined}
            crossOrigin={clip.url.includes("/storage/v1/object/public/portfolio-videos/") ? "anonymous" : undefined}
            preload="metadata" playsInline muted controls />
          <VideoTrimEditor key={clip.trim?.start + ":" + clip.trim?.end} clip={clip}
            onChange={trim => onChange(clips.map((entry, index) => index === i ? { ...entry, trim } : entry))} />
          {!background && <VideoAnnotations clip={clip}
            onChange={patch => onChange(clips.map((entry, index) => index === i ? { ...entry, ...patch } : entry))} />}
          {!background && <input className="w-full border-b border-line py-1" aria-label={`Clip ${i + 1} title`} placeholder="Clip title" value={clip.title} maxLength={200}
            onChange={e => onChange(clips.map((c, n) => n === i ? { ...c, title: e.target.value } : c))} />}
          <label className="block">Video thumbnail
            <input type="file" className="block w-full" accept="image/png,image/jpeg,image/webp"
              onChange={e => { const file = e.target.files?.[0]; e.target.value = ""; if (file) void poster(clip.url, file); }} />
          </label>
          {clip.poster && <img src={clip.poster} alt="Selected video thumbnail" className="h-16 max-w-full object-contain" />}
          <div className="flex flex-wrap gap-3 text-xs">
            <button type="button" className="underline" onClick={e => {
              const el = e.currentTarget.closest("fieldset")?.querySelector("video");
              if (el) void poster(clip.url, el);
            }}>Use current frame</button>
            {clip.poster && <button type="button" className="underline" onClick={() => onChange(clips.map((c,n) => i === n ? { ...c, poster: "" } : c))}>Clear thumbnail</button>}
            {i > 0 && <button type="button" className="underline" onClick={() => onChange([clip, ...clips.filter((_,n) => i !== n)])}>Make lead preview</button>}
            <button type="button" className="underline" onClick={() => onChange(clips.filter((_,n) => i !== n))}>Remove video</button>
          </div>
        </fieldset>
      ))}
    </div>
  );
}
