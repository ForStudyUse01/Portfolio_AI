"use client";

import { useEffect, useRef, useState } from "react";
import { Captions, Maximize, Minimize, Pause, PictureInPicture2, Play, Volume2, VolumeX } from "lucide-react";
import { playbackRange, visibleChapters, type Clip } from "@/lib/portfolio/clips";

const SPEEDS = [.5, .75, 1, 1.25, 1.5, 1.75, 2];

type AppleVideo = HTMLVideoElement & {
  webkitSupportsPresentationMode?: (mode: string) => boolean;
  webkitSetPresentationMode?: (mode: "inline" | "picture-in-picture") => void;
  webkitPresentationMode?: string;
};

function timestamp(seconds: number) {
  const value = Math.max(0, Math.floor(seconds));
  return Math.floor(value / 60) + ":" + String(value % 60).padStart(2, "0");
}

export function CinematicPlayer({ clip, label, autoPlay, onError }: {
  clip: Clip; label: string; autoPlay: boolean; onError: () => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const ref = useRef<AppleVideo>(null);
  const captionTrack = useRef<HTMLTrackElement | null>(null);
  const [duration, setDuration] = useState(0);
  const [position, setPosition] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);
  const [theater, setTheater] = useState(false);
  const [failedPlay, setFailedPlay] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [captionsOn, setCaptionsOn] = useState(false);
  const [pipAvailable, setPipAvailable] = useState(false);
  const [pip, setPip] = useState(false);
  const [notice, setNotice] = useState("");
  const { start, end } = playbackRange(duration, clip.trim);
  const length = end - start;
  const chapters = visibleChapters(clip.chapters, { start, end });
  const chapter = chapters.findLastIndex(item => item.time <= position);

  useEffect(() => {
    const video = ref.current;
    if (!video || !clip.captions) return;
    const url = URL.createObjectURL(new Blob([clip.captions], { type: "text/vtt" }));
    const track = document.createElement("track");
    track.kind = "captions";
    track.label = "Captions";
    track.src = url;
    track.onerror = () => setNotice("Captions could not be loaded.");
    video.append(track);
    captionTrack.current = track;
    return () => {
      captionTrack.current = null;
      track.remove();
      URL.revokeObjectURL(url);
    };
  }, [clip.captions]);

  useEffect(() => {
    if (captionTrack.current) captionTrack.current.track.mode = captionsOn ? "showing" : "disabled";
  }, [captionsOn, clip.captions]);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    const initialize = () => {
      if (video.readyState < 1) return;
      setDuration(video.duration);
      if (clip.trim) {
        const initial = playbackRange(video.duration, clip.trim).start;
        video.currentTime = initial;
        setPosition(initial);
      }
      setPlaying(!video.paused);
    };
    initialize();
    video.addEventListener("loadedmetadata", initialize);
    return () => video.removeEventListener("loadedmetadata", initialize);
  }, [clip.trim]);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    const sync = () => {
      setPipAvailable(Boolean(
        (document.pictureInPictureEnabled && video.requestPictureInPicture) ||
        video.webkitSupportsPresentationMode?.("picture-in-picture"),
      ));
      setPip(document.pictureInPictureElement === video || video.webkitPresentationMode === "picture-in-picture");
    };
    const events = ["loadedmetadata", "enterpictureinpicture", "leavepictureinpicture", "webkitpresentationmodechanged"];
    events.forEach(event => video.addEventListener(event, sync));
    sync();
    return () => events.forEach(event => video.removeEventListener(event, sync));
  }, []);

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

  async function togglePip() {
    const video = ref.current;
    if (!video) return;
    setNotice("");
    try {
      if (document.pictureInPictureElement === video) await document.exitPictureInPicture();
      else if (document.pictureInPictureEnabled && video.requestPictureInPicture) await video.requestPictureInPicture();
      else video.webkitSetPresentationMode?.(pip ? "inline" : "picture-in-picture");
    } catch {
      setNotice("Picture-in-picture could not start. Play the video and try again.");
    }
  }

  function seek(value: number) {
    if (ref.current) ref.current.currentTime = value;
    setPosition(value);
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
        onDurationChange={event => setDuration(event.currentTarget.duration)}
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
        <div className="pf-player-timeline">
          <input type="range" aria-label="Seek video" aria-valuetext={timestamp(position - start)} min={0} max={length || 1} step={.01}
            disabled={!length} value={Math.max(0, Math.min(length, position - start))}
            onChange={event => seek(start + Number(event.target.value))} />
          {chapters.map((item, index) => (
            <i key={index} aria-hidden="true" style={{ insetInlineStart: `calc(8px + (100% - 16px) * ${(item.time - start) / length})` }} />
          ))}
        </div>
        <button type="button" aria-label={muted ? "Unmute" : "Mute"} onClick={() => setMuted(!muted)}>{muted ? <VolumeX /> : <Volume2 />}</button>
        {clip.captions && <button type="button" aria-label="Captions" aria-pressed={captionsOn} onClick={() => setCaptionsOn(!captionsOn)}><Captions /></button>}
        {pipAvailable && <button type="button" aria-label={pip ? "Exit picture-in-picture" : "Picture-in-picture"} disabled={!duration} onClick={() => void togglePip()}><PictureInPicture2 /></button>}
        <button type="button" aria-label={fullscreen || theater ? "Exit fullscreen" : "Fullscreen"} onClick={() => void expand()}>{fullscreen || theater ? <Minimize /> : <Maximize />}</button>
        <select aria-label="Playback speed" value={speed} onChange={event => {
          const rate = Number(event.target.value);
          setSpeed(rate);
          if (ref.current) ref.current.playbackRate = rate;
        }}>
          {SPEEDS.map(rate => <option key={rate} value={rate}>{rate}×</option>)}
        </select>
        {chapters.length > 0 && <select className="pf-player-chapters" aria-label="Chapters" value={chapter} onChange={event => {
          const item = chapters[Number(event.target.value)];
          if (item) seek(item.time);
        }}>
          <option value={-1} disabled>Chapters</option>
          {chapters.map((item, index) => <option key={index} value={index}>{timestamp(item.time - start)} · {item.title}</option>)}
        </select>}
      </div>
      {failedPlay && <p role="status">Playback could not start. Press Play to retry.</p>}
      {notice && <p role="status">{notice}</p>}
    </div>
  );
}
