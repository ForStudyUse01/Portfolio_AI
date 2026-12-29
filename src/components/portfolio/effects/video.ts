import { playbackRange, type Trim } from "@/lib/portfolio/clips";
import { asset } from "@/lib/preview";
import { clamp, layer, onScroll, onVisible, viewport, watch } from "./runtime";

export function mountVideo(root: HTMLElement, kind: string, mode: "scroll" | "loop", url?: string, poster?: string, trim?: Trim) {
  const src = kind === "custom" ? url : asset("/aurora-flow.mp4");
  if (!src) return;
  return watch(root, "header.pf-section, header.ds-id", (hero) => {
    const host = layer(hero, "film");
    hero.append(host);
    host.dataset.tone = kind;
    const video = document.createElement("video");
    if (kind === "custom" && poster) {
      video.poster = poster;
      host.dataset.ready = "";
    }
    video.muted = true;
    video.playsInline = true;
    video.loop = mode === "loop";
    video.preload = "metadata";
    host.append(video);
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "pf-film-toggle";
    let visible = false, paused = false, loaded = false, target = 0;
    function seek() {
      if (!visible || paused || video.seeking || !Number.isFinite(video.duration) || mode !== "scroll") return;
      const range = playbackRange(video.duration, trim);
      const seconds = range.start + target * Math.max(0, range.end - range.start - .04);
      if (Math.abs(video.currentTime - seconds) > .025) video.currentTime = seconds;
    }
    function update() {
      if (!visible || paused || mode !== "scroll") return;
      const r = hero.getBoundingClientRect();
      target = clamp((viewport(hero).top - r.top) / Math.max(1, r.height * .88));
      seek();
    }
    function sync() {
      toggle.textContent = paused ? "Play background" : "Pause background";
      if (!visible || paused) { video.pause(); return; }
      if (!loaded) {
        loaded = true;
        video.src = src!;
      }
      if (mode === "loop") {
        void video.play().catch(() => {
          if (visible && !video.error) { paused = true; toggle.textContent = "Play background"; }
        });
      } else update();
    }
    video.onloadedmetadata = () => {
      if (mode === "scroll") update();
      else if (trim) video.currentTime = playbackRange(video.duration, trim).start;
    };
    video.ontimeupdate = () => {
      if (mode !== "loop" || !trim) return;
      const range = playbackRange(video.duration, trim);
      if (video.currentTime >= range.end || video.currentTime < range.start) video.currentTime = range.start;
    };
    video.onseeked = seek;
    video.onloadeddata = () => { host.dataset.ready = ""; };
    video.onerror = () => { host.hidden = true; toggle.remove(); };
    if (mode === "loop") {
      toggle.onclick = () => { paused = !paused; sync(); };
      hero.append(toggle);
    }
    const stop = onVisible(hero, (active) => { visible = active; sync(); });
    const stopScroll = mode === "scroll" ? onScroll(update) : undefined;
    return () => {
      stop();
      stopScroll?.();
      visible = false;
      video.onloadedmetadata = video.onloadeddata = video.onseeked = video.onerror = null;
      video.pause();
      video.removeAttribute("src");
      video.load();
      host.remove();
      toggle.remove();
    };
  });
}
