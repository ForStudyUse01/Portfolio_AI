"use client";

import { useRef, useState } from "react";
import { CinematicPlayer } from "./CinematicPlayer";
import type { Clip } from "@/lib/portfolio/clips";

export function VideoGallery({ clips, title, startPlaying = false }: { clips: Clip[]; title: string; startPlaying?: boolean }) {
  const [index, setIndex] = useState(0);
  const [play, setPlay] = useState(startPlaying);
  const [failed, setFailed] = useState(false);
  const touch = useRef<{x: number; y: number} | null>(null);
  const current = index < clips.length ? index : 0;
  const clip = clips[current];
  if (!clip) return null;
  const select = (next: number) => {
    setPlay(true);
    setFailed(false);
    setIndex((next + clips.length) % clips.length);
  };
  return (
    <div className="pf-videos" role="region" aria-label={title + " video gallery"}
      onKeyDown={e => {
        if (e.target instanceof Element && e.target.closest(".pf-player") || clips.length < 2) return;
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
          e.preventDefault();
          select(current + (e.key === "ArrowRight" ? 1 : -1));
        }
      }}>
      <div className="pf-video-screen" onTouchStart={e => {
        const t = e.touches[0];
        touch.current = t && e.touches.length === 1 && t.clientY < e.currentTarget.getBoundingClientRect().bottom - 54
          ? { x: t.clientX, y: t.clientY } : null;
      }} onTouchEnd={e => {
        const from = touch.current, to = e.changedTouches[0];
        touch.current = null;
        if (!from || !to || clips.length < 2) return;
        const dx = to.clientX - from.x;
        if (Math.abs(dx) > Math.max(55, Math.abs(to.clientY - from.y) * 1.5)) select(current + (dx > 0 ? -1 : 1));
      }}>
        {failed ? <p role="status">This video could not load. <button type="button" onClick={() => select(current)}>Retry</button></p> :
          <CinematicPlayer key={current + ":" + clip.url} clip={clip} label={clip.title || title + " video " + (current + 1)}
            autoPlay={play} onError={() => setFailed(true)} />}
      </div>
      {clips.length > 1 && <>
        <div className="pf-video-controls">
          <button type="button" onClick={() => select(current - 1)} aria-label="Previous video">←</button>
          <span aria-live="polite">{current + 1} / {clips.length} · {clip.title || title}</span>
          <button type="button" onClick={() => select(current + 1)} aria-label="Next video">→</button>
        </div>
        <div className="pf-video-strip">
          {clips.map((item, i) => (
            <button key={i} type="button" aria-pressed={i === current} aria-label={`Show video ${i + 1}: ${item.title || title}`} onClick={() => select(i)}>
              {item.poster ? <img src={item.poster} alt="" /> : <span>▶ {i + 1}</span>}
            </button>
          ))}
        </div>
      </>}
    </div>
  );
}
