"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";

export function ProjectRail({ count, pin, depth, motion, children }: {
  count: number; pin: boolean; depth: boolean; motion: boolean; children: ReactNode;
}) {
  const track = useRef<HTMLDivElement>(null);
  const seek = useRef<(index: number) => void>(() => {});
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    const rail = track.current!;
    const panel = rail.parentElement!;
    const scene = panel.parentElement!;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const desktop = matchMedia("(min-width: 900px) and (pointer: fine)");
    let distance = 0, top = 0, frame = 0;
    const animate = () => motion && !reduced.matches;
    function paint() {
      const position = rail.scrollLeft / Math.max(1, rail.clientWidth);
      setCurrent(Math.round(position));
      panel.style.setProperty("--project-progress", String((position + 1) / count));
      Array.from(rail.children).forEach((slide, i) => {
        const offset = Math.max(-1, Math.min(1, i - position));
        (slide as HTMLElement).style.setProperty("--turn", String(depth && animate() ? offset : 0));
      });
    }
    function sync() {
      frame = 0;
      if (distance) {
        const progress = Math.min(1, Math.max(0, (top - scene.getBoundingClientRect().top) / distance));
        rail.scrollLeft = progress * (rail.scrollWidth - rail.clientWidth);
      }
      paint();
    }
    function schedule() {
      if (!frame && distance) frame = requestAnimationFrame(sync);
    }
    function measure() {
      const room = window.innerHeight - panel.offsetHeight;
      const enabled = pin && animate() && desktop.matches && room >= 128 && rail.clientWidth >= 680;
      top = Math.max(72, room / 2);
      distance = enabled ? Math.round(Math.min(850, rail.clientWidth * .8) * (count - 1)) : 0;
      scene.toggleAttribute("data-pinned", enabled);
      scene.style.setProperty("--rail-top", top + "px");
      // Include the complete travel in the sticky containing block.
      scene.style.height = enabled ? panel.offsetHeight + distance + "px" : "";
      sync();
    }
    function scrollPage(y: number, immediate: boolean) {
      const event = new CustomEvent("pf-seek", { detail: { y, immediate }, bubbles: true, cancelable: true });
      if (scene.dispatchEvent(event)) window.scrollTo({ top: y, behavior: immediate ? "instant" : "smooth" });
      if (immediate) sync();
    }
    function go(index: number, focus = false) {
      if (index === count && distance) {
        scrollPage(window.scrollY + scene.getBoundingClientRect().bottom - 72, true);
        const next = scene.closest("section")?.nextElementSibling;
        if (next instanceof HTMLElement) {
          const temporary = !next.hasAttribute("tabindex");
          if (temporary) next.tabIndex = -1;
          next.focus({ preventScroll: true });
          if (temporary) next.addEventListener("blur", () => next.removeAttribute("tabindex"), { once: true });
        }
        return;
      }
      const next = Math.max(0, Math.min(count - 1, index));
      if (distance) {
        const y = window.scrollY + scene.getBoundingClientRect().top - top + distance * next / (count - 1);
        scrollPage(y, focus);
      } else {
        rail.scrollTo({ left: next * rail.clientWidth, behavior: animate() && !focus ? "smooth" : "instant" });
      }
    }
    function focusSlide(event: FocusEvent) {
      const item = (event.target as Element).closest(".pf-slide");
      if (item && !item.querySelector("dialog[open]") && (event.target as Element).matches(":focus-visible")) {
        go(Array.from(rail.children).indexOf(item), true);
      }
    }
    seek.current = go;
    const resize = new ResizeObserver(measure);
    resize.observe(panel);
    measure();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", measure);
    rail.addEventListener("scroll", paint, { passive: true });
    rail.addEventListener("focusin", focusSlide);
    reduced.addEventListener("change", measure);
    desktop.addEventListener("change", measure);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", measure);
      rail.removeEventListener("scroll", paint);
      rail.removeEventListener("focusin", focusSlide);
      reduced.removeEventListener("change", measure);
      desktop.removeEventListener("change", measure);
    };
  }, [count, pin, depth, motion]);

  return (
    <div className="pf-reel" role="region" aria-label="Project showcase" aria-roledescription="carousel">
      <div className="pf-reel-panel">
        <div className="pf-reel-controls">
          <span>{String(current + 1).padStart(2, "0")} / {String(count).padStart(2, "0")}</span>
          <div className="pf-reel-meter" aria-hidden="true" />
          <button type="button" className="pf-skip-reel" onClick={() => seek.current(count)}>Skip projects</button>
          <button type="button" aria-label="Previous project" disabled={!current} onClick={() => seek.current(current - 1)}><ArrowLeft /></button>
          <button type="button" aria-label="Next project" disabled={current >= count - 1} onClick={() => seek.current(current + 1)}><ArrowRight /></button>
        </div>
        <div ref={track} className="pf-reel-track" tabIndex={0} aria-label="Projects" role="group" onKeyDown={e => {
          if (e.target !== e.currentTarget) return;
          const keys: Record<string, number> = { ArrowLeft: current - 1, ArrowRight: current + 1, Home: 0, End: count - 1 };
          if (Object.hasOwn(keys, e.key)) {
            e.preventDefault();
            seek.current(Math.min(count - 1, keys[e.key]!));
          }
        }}>{children}</div>
      </div>
    </div>
  );
}
