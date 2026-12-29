"use client";

import { useEffect, useRef, useState } from "react";
import { Maximize, Minimize, Pause, Play, Volume2, VolumeX } from "lucide-react";
import { playbackRange, type Clip } from "@/lib/portfolio/clips";

function timestamp(seconds: number) {
  const value = Math.max(0, Math.floor(seconds));
  return Math.floor(value / 60) + ":" + String(value % 60).padStart(2, "0");
}

export function CinematicPlayer({ clip, label, autoPlay, onError }: {
  clip: Clip; label: string; autoPlay: boolean; onError: () => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const ref = useRef<HTMLVideoElement>(null);
  const [duration, setDuration] = useState(0);
  const [position, setPosition] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);
  const [theater, setTheater] = useState(false);
  const [failedPlay, setFailedPlay] = useState(false);
  const { start, end } = playbackRange(duration, clip.trim);
  const length = end - start;

  useEffect(() => {
    const sync = () => setFullscreen(document.fullscreenElement === container.current);
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);

  async function toggle() {
    const video = ref.current;
    if (!video) return;
    if (!video.paused) return video.pause();
    if (end && video.currentTime >= end - .04) video.currentTime = start;
    setFailedPlay(false);
    try { await video.play(); }
    catch { setFailedPlay(true); }
  }

  async function expand() {
    if (theater) return setTheater(false);
    if (fullscreen) return void document.exitFullscreen();
    try {
      if (!container.current?.requestFullscreen) return setTheater(true);
      await container.current.requestFullscreen();
    } catch { setTheater(true); }
  }

  return (
    <div ref={container} className="pf-player" data-theater={theater || undefined} role="group" aria-label={label}
      onKeyDown={event => {
        if (event.key === "Escape" && theater) {
          event.stopPropagation();
          event.preventDefault();
          setTheater(false);
        }
      }}>
      <video ref={ref} src={clip.url} poster={clip.poster || undefined} aria-label={label} playsInline muted={muted}
        preload="metadata" autoPlay={autoPlay} onError={onError}
        onLoadedMetadata={event => {
          const video = event.currentTarget;
          setDuration(video.duration);
          video.currentTime = playbackRange(video.duration, clip.trim).start;
        }}
        onTimeUpdate={event => {
          const video = event.currentTarget;
          if (video.currentTime < start - .04) video.currentTime = start;
          if (end && video.currentTime >= end) {
            video.pause();
            if (clip.trim && video.currentTime > end) video.currentTime = end;
          }
          setPosition(Math.min(end, Math.max(start, video.currentTime)));
        }}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)} />
      <div className="pf-player-bar">
        <button type="button" aria-label={playing ? "Pause" : "Play"} onClick={() => void toggle()}>{playing ? <Pause /> : <Play />}</button>
        <span className="pf-player-clock">{timestamp(position - start)} / {timestamp(length)}</span>
        <input type="range" aria-label="Seek video" aria-valuetext={timestamp(position - start)} min={0} max={length || 1} step={.01}
          disabled={!length} value={Math.max(0, Math.min(length, position - start))} onChange={event => {
            const value = start + Number(event.target.value);
            if (ref.current) ref.current.currentTime = value;
            setPosition(value);
          }} />
        <button type="button" aria-label={muted ? "Unmute" : "Mute"} onClick={() => setMuted(!muted)}>{muted ? <VolumeX /> : <Volume2 />}</button>
        <button type="button" aria-label={fullscreen || theater ? "Exit fullscreen" : "Fullscreen"} onClick={() => void expand()}>{fullscreen || theater ? <Minimize /> : <Maximize />}</button>
      </div>
      {failedPlay && <p role="status">Playback could not start. Press Play to retry.</p>}
    </div>
  );
}
