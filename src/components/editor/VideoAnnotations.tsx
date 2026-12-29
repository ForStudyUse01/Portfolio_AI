"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { CaptionFile } from "@/lib/portfolio/schema";
import type { Clip } from "@/lib/portfolio/clips";

type Annotations = Pick<Clip, "captions" | "chapters">;

export function VideoAnnotations({ clip, onChange }: { clip: Clip; onChange: (patch: Annotations) => void }) {
  const root = useRef<HTMLDivElement>(null);
  const latest = useRef(onChange);
  const captionRequest = useRef(0);
  const [time, setTime] = useState("");
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");
  const chapters = clip.chapters ?? [];
  useLayoutEffect(() => { latest.current = onChange; });
  useLayoutEffect(() => () => { captionRequest.current++; }, []);
  const video = () => root.current?.closest("fieldset")?.querySelector("video");

  async function loadCaptions(file: File) {
    const request = ++captionRequest.current;
    if (file.size > 32_000) return setError("Choose a WebVTT file up to 16,000 characters.");
    try {
      const text = await file.text();
      if (request !== captionRequest.current) return;
      const parsed = CaptionFile.safeParse(text);
      if (!parsed.success) return setError("Choose a WebVTT file with timed cues and at most 16,000 characters.");
      latest.current({ captions: parsed.data });
      setError("");
    } catch {
      if (request === captionRequest.current) setError("The caption file could not be read.");
    }
  }

  function addChapter() {
    const seconds = Number(time);
    const duration = video()?.duration ?? Infinity;
    if (!title.trim() || !time || !Number.isFinite(seconds) || seconds < 0 || seconds >= duration || seconds > 86400) {
      return setError("Enter a title and a time within the original clip.");
    }
    if (chapters.some(chapter => chapter.time === seconds)) return setError("A chapter already starts at that time.");
    if (chapters.length >= 20) return setError("A clip can have up to 20 chapters.");
    onChange({ chapters: [...chapters, { time: seconds, title: title.trim() }].sort((a, b) => a.time - b.time) });
    setTime("");
    setTitle("");
    setError("");
  }

  return (
    <details className="rounded-control border border-line p-2">
      <summary className="cursor-pointer">Captions and chapters</summary>
      <div ref={root} className="mt-2 space-y-3">
        <label className="block">Upload WebVTT captions<input className="block w-full" type="file" accept=".vtt,text/vtt"
          onChange={event => { const file = event.target.files?.[0]; event.target.value = ""; if (file) void loadCaptions(file); }} /></label>
        {clip.captions && <button type="button" className="underline" onClick={() => { captionRequest.current++; onChange({ captions: undefined }); }}>Remove captions</button>}
        <p className="text-xs text-muted">Use times from the original clip. The player shows chapters within the saved trim.</p>
        <ul className="space-y-1">
          {chapters.map((chapter, index) => (
            <li className="flex justify-between gap-2" key={chapter.time}>
              <span>{chapter.time}s · {chapter.title}</span>
              <button type="button" className="underline" aria-label={"Remove chapter " + chapter.title}
                onClick={() => onChange({ chapters: chapters.filter((_, i) => i !== index) })}>Remove</button>
            </li>
          ))}
        </ul>
        {chapters.length < 20 && <div className="grid grid-cols-2 gap-2">
          <label>Chapter time (seconds)<input className="block w-full border border-line p-1" type="number" min="0" step=".01" value={time} onChange={event => setTime(event.target.value)} /></label>
          <label>Chapter title<input className="block w-full border border-line p-1" value={title} maxLength={80} onChange={event => setTitle(event.target.value)} /></label>
          <button type="button" className="text-left underline" onClick={() => {
            const current = video();
            if (!current || current.readyState < 1) return setError("Wait for the video to load.");
            setTime(current.currentTime.toFixed(2));
          }}>Use current time</button>
          <button type="button" className="text-left underline" onClick={addChapter}>Add chapter</button>
        </div>}
        {error && <p role="alert">{error}</p>}
      </div>
    </details>
  );
}
