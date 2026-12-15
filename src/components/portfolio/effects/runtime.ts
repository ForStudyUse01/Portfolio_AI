/** Shared plumbing for the visual effects. No effect-specific code here. */
import type { EffectOptions } from "./config";

export interface Env {
  /** Draw a motionless form only: the editor, or reduced motion. */
  still: boolean;
  /** 0.7 for subtle motion, 1 for lively. */
  strength: number;
  /** Visible projects, for effects that show the owner's work. */
  works: { title: string; image?: string }[];
}

export type Cleanup = () => void;
export type Mount = (root: HTMLElement, target: string, env: Env, options: EffectOptions) => Cleanup;

/**
 * Attaches to every element matching the selector, now and after React
 * re-renders, and detaches from elements that leave the page.
 */
export function watch(root: HTMLElement, selector: string, attach: (el: HTMLElement) => Cleanup | void): Cleanup {
  const live = new Map<HTMLElement, Cleanup | void>();
  let queued = 0;
  const sync = () => {
    queued = 0;
    const found = new Set(selector === ":root" ? [root] : root.querySelectorAll<HTMLElement>(selector));
    for (const [el, cleanup] of live) {
      if (found.has(el)) continue;
      cleanup?.();
      live.delete(el);
    }
    for (const el of found) if (!live.has(el)) live.set(el, attach(el));
  };
  sync();
  const observer = new MutationObserver(() => {
    queued ||= requestAnimationFrame(sync);
  });
  observer.observe(root, { childList: true, subtree: true });
  return () => {
    observer.disconnect();
    cancelAnimationFrame(queued);
    for (const cleanup of live.values()) cleanup?.();
    live.clear();
  };
}

/** An animation loop that stops as soon as `step` returns false. */
export function loop(step: (now: number) => boolean) {
  let id = 0;
  const tick = (now: number) => {
    id = step(now) ? requestAnimationFrame(tick) : 0;
  };
  return {
    start() {
      id ||= requestAnimationFrame(tick);
    },
    stop() {
      cancelAnimationFrame(id);
      id = 0;
    },
  };
}

export function onVisible(el: Element, change: (visible: boolean) => void, threshold = 0): Cleanup {
  const observer = new IntersectionObserver(([entry]) => change(entry!.isIntersecting), { threshold });
  observer.observe(el);
  return () => observer.disconnect();
}

/** Runs once per frame while anything scrolls or the window resizes, and once now. */
export function onScroll(update: () => void): Cleanup {
  let queued = 0;
  const run = () => {
    queued = 0;
    update();
  };
  const queue = () => {
    queued ||= requestAnimationFrame(run);
  };
  // Capture also catches scrolling inside the preview dialog and the editor.
  document.addEventListener("scroll", queue, { capture: true, passive: true });
  window.addEventListener("resize", queue, { passive: true });
  queue();
  return () => {
    document.removeEventListener("scroll", queue, { capture: true });
    window.removeEventListener("resize", queue);
    cancelAnimationFrame(queued);
  };
}

/** The part of the screen the portfolio scrolls in. */
export function viewport(el: HTMLElement): { top: number; height: number } {
  for (let node = el.parentElement; node && node !== document.body && node !== document.documentElement; node = node.parentElement) {
    if (/(auto|scroll)/.test(getComputedStyle(node).overflowY) && node.scrollHeight > node.clientHeight) {
      return { top: node.getBoundingClientRect().top, height: node.clientHeight };
    }
  }
  return { top: 0, height: window.innerHeight };
}

export const clamp = (n: number, min = 0, max = 1) => Math.min(max, Math.max(min, n));

/** Adds a decorative child that can never be clicked or read aloud. */
export function layer(host: HTMLElement, name: string, where: "behind" | "above" = "behind") {
  // Attributes survive React re-renders, which rewrite class names.
  host.setAttribute("data-fx-host", "");
  if (getComputedStyle(host).position === "static") host.setAttribute("data-fx-rel", "");
  const el = document.createElement("span");
  el.className = `fx-layer fx-${where} fx-${name}`;
  el.setAttribute("aria-hidden", "true");
  if (where === "behind") host.prepend(el);
  else host.append(el);
  return el;
}

export type Rgb = [number, number, number];

/** Any CSS colour as 0-255 channels, or null when it is fully transparent. */
export function toRgb(color: string): Rgb | null {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const g = canvas.getContext("2d", { willReadFrequently: true });
  if (!g) return null;
  g.fillStyle = color;
  g.fillRect(0, 0, 1, 1);
  const [r, gr, b, a] = g.getImageData(0, 0, 1, 1).data;
  return a! < 8 ? null : [r!, gr!, b!];
}

/** The colour actually painted behind an element. */
export function backgroundOf(el: Element): Rgb {
  for (let node: Element | null = el; node; node = node.parentElement) {
    const rgb = toRgb(getComputedStyle(node).backgroundColor);
    if (rgb) return rgb;
  }
  return [255, 255, 255];
}

export const accentOf = (el: Element): Rgb => toRgb(getComputedStyle(el).getPropertyValue("--pf-accent").trim()) ?? [43, 68, 224];
export const isDark = ([r, g, b]: Rgb) => 0.2126 * r + 0.7152 * g + 0.0722 * b < 110;
export const mix = (a: Rgb, b: Rgb, t: number): Rgb => [0, 1, 2].map((i) => Math.round(a[i]! + (b[i]! - a[i]!) * t)) as Rgb;
export const css = ([r, g, b]: Rgb, alpha = 1) => `rgb(${r} ${g} ${b} / ${alpha})`;

export function program(gl: WebGLRenderingContext, vertex: string, fragment: string): WebGLProgram | null {
  const p = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(p, shader);
    gl.deleteShader(shader);
  }
  gl.bindAttribLocation(p, 0, "vertex");
  gl.linkProgram(p);
  return gl.getProgramParameter(p, gl.LINK_STATUS) ? p : null;
}

/** One rectangle covering the canvas, as attribute 0. */
export function quad(gl: WebGLRenderingContext) {
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
}

export const release = (gl: WebGLRenderingContext) => gl.getExtension("WEBGL_lose_context")?.loseContext();
