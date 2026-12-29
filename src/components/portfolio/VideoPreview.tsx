"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { playbackRange, type Clip } from "@/lib/portfolio/clips";
import { VideoGallery } from "./VideoGallery";

export function VideoPreview({ title, clips }: { title: string; clips: Clip[] }) {
  const { url: src, poster, trim } = clips[0]!;
  const ref = useRef<HTMLDialogElement>(null);
  const visual = useRef<HTMLElement | null>(null);
  const [hover, setHover] = useState(false);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    const card = ref.current?.closest("article");
    if (!card) return;
    visual.current = card.querySelector(".pf-slide-visual");
    if (card.closest('[data-motion="none"]')) return;
    const media = matchMedia("(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)");
    const enter = (event: PointerEvent) => {
      const target = event.target;
      if (media.matches && target instanceof Element) setHover(Boolean(target.closest(".pf-shot,.pf-cover,.mn-frame,.cr-shot,.pf-preview-trigger")));
    };
    const leave = () => setHover(false);
    card.addEventListener("pointerover", enter);
    card.addEventListener("pointerleave", leave);
    card.addEventListener("pointerdown", leave);
    media.addEventListener("change", leave);
    window.addEventListener("scroll", leave, true);
    return () => {
      card.removeEventListener("pointerover", enter);
      card.removeEventListener("pointerleave", leave);
      card.removeEventListener("pointerdown", leave);
      media.removeEventListener("change", leave);
      window.removeEventListener("scroll", leave, true);
    };
  }, []);
  const teaser = hover && !open && !error && <video className="pf-teaser" poster={poster || undefined} src={src} muted autoPlay playsInline aria-hidden="true"
    onLoadedMetadata={event => { event.currentTarget.currentTime = playbackRange(event.currentTarget.duration, trim).start; }}
    onTimeUpdate={event => {
      const video = event.currentTarget;
      if (trim && video.currentTime >= playbackRange(video.duration, trim).end) video.pause();
    }}
    onError={() => setError(true)} />;
  return (
    <div className="pf-preview">
      <button className="pf-preview-trigger" type="button" aria-haspopup="dialog" onClick={() => {
        setError(false); setHover(false); setOpen(true); ref.current?.showModal();
      }}>
        {poster && <img className="pf-video-poster" src={poster} alt="" />}
        <span>▶ Play preview</span>
        {clips.length > 1 && <small>{clips.length} videos</small>}
      </button>
      {teaser && visual.current ? createPortal(teaser, visual.current) : teaser}
      <dialog ref={ref} aria-label={title + " preview"} onClose={() => setOpen(false)}>
        <div><strong>{title}</strong><button type="button" onClick={() => ref.current?.close()}>Close</button></div>
        {open && <VideoGallery clips={clips} title={title} startPlaying />}
      </dialog>
    </div>
  );
}
