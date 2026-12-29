"use client";

import { useRef, useState } from "react";
import type { Clip, Trim } from "@/lib/portfolio/clips";

export function VideoTrimEditor({ clip, onChange }: { clip: Clip; onChange: (trim?: Trim) => void }) {
  const root = useRef<HTMLDivElement>(null);
  const [start, setStart] = useState(String(clip.trim?.start ?? 0));
  const [end, setEnd] = useState(String(clip.trim?.end ?? ""));
  const [error, setError] = useState("");
  const player = () => root.current?.closest("fieldset")?.querySelector("video");
  function mark(set: (value: string) => void) {
    const video = player();
    if (!video || !Number.isFinite(video.duration)) return setError("Wait for the video to load.");
    video.pause();
    set(video.currentTime.toFixed(2));
    setError("");
  }
  function apply() {
    const video = player();
    const first = Number(start);
    const last = end === "" ? video?.duration ?? NaN : Number(end);
    if (!video || !Number.isFinite(video.duration)) return setError("Wait for the video to load.");
    const boundedEnd = Math.min(last, video.duration);
    if (!Number.isFinite(first) || !Number.isFinite(last) || first < 0 || last > video.duration + .02 || boundedEnd - first < .1 || boundedEnd > 86400) {
      return setError("Choose a valid start and end within the clip, at least 0.1 seconds apart.");
    }
    video.pause();
    video.currentTime = first;
    onChange({ start: first, end: boundedEnd });
    setError("");
  }
  return (
    <details className="rounded-control border border-line p-2">
      <summary className="cursor-pointer">Trim video{clip.trim ? ` (${clip.trim.start.toFixed(1)}–${clip.trim.end.toFixed(1)}s)` : ""}</summary>
      <div ref={root} className="mt-2 space-y-2">
        <p className="text-xs text-muted">Set the range visitors can play. The original file stays in storage.</p>
        <div className="grid grid-cols-2 gap-2">
          <label>Start (seconds)<input className="block w-full border border-line p-1" type="number" min="0" step=".01" value={start} onChange={e => setStart(e.target.value)} /></label>
          <label>End (seconds)<input className="block w-full border border-line p-1" type="number" min="0" step=".01" placeholder="End of video" value={end} onChange={e => setEnd(e.target.value)} /></label>
          <button type="button" className="text-left underline" onClick={() => mark(setStart)}>Mark start</button>
          <button type="button" className="text-left underline" onClick={() => mark(setEnd)}>Mark end</button>
        </div>
        {error && <p role="alert">{error}</p>}
        <div className="flex gap-3">
          <button type="button" className="underline" onClick={apply}>Apply trim</button>
          {clip.trim && <button type="button" className="underline" onClick={() => onChange(undefined)}>Reset trim</button>}
        </div>
      </div>
    </details>
  );
}
