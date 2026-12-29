/**
 * Scroll motion for portfolio templates, applied to the markup that is already
 * on the page. It adds no wrapper elements, so layouts, selectors and the
 * editor's `data-ai-*` boundaries stay as they are.
 *
 * Without this script the page is complete and fully visible. With it, only
 * content that is still below the fold is held back until it scrolls into view.
 * Everything it sets is its own (`data-m`, `--m-*`), and `destroy` removes it.
 */
import { animate, steps } from "framer-motion";
import type { Fx, Recipe, Rule, Track } from "./recipes";

export interface ScrollState {
  /** 0 at the top of the portfolio, 1 at its end. */
  progress: number;
  /** True once the reader is more than a screen into it. */
  deep: boolean;
}

export interface Controller {
  /** Picks up elements added since the last call. Safe to call after every render. */
  scan(): void;
  destroy(): void;
}

interface Target {
  rule: Rule;
  played: boolean;
  stop?: () => void;
}

/** Longest wait inside one staggered group, so a long list never crawls. */
const MAX_DELAY = 0.45;
const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

function keyframes(fx: Fx, k: number): Record<string, string[]> {
  const move = (from: string) => ({ opacity: ["0", "1"], transform: [from, "translate(0px, 0px)"] });
  const clip = (from: string) => ({ opacity: ["0", "1"], clipPath: [from, "inset(-30% -10% -30% -10%)"] });
  switch (fx) {
    case "fade":
      return { opacity: ["0", "1"] };
    case "rise":
      return move(`translate(0px, ${28 * k}px)`);
    case "drift":
      return move(`translate(0px, ${10 * k}px)`);
    case "left":
      return move(`translate(${-48 * k}px, 0px)`);
    case "right":
      return move(`translate(${48 * k}px, 0px)`);
    case "sweep-left":
      return move(`translate(${-120 * k}px, 0px)`);
    case "sweep-right":
      return move(`translate(${120 * k}px, 0px)`);
    case "mask":
      return { ...clip("inset(-30% -10% 100% -10%)"), transform: [`translate(0px, ${0.55 * k}em)`, "translate(0px, 0em)"] };
    case "wipe":
    case "type":
      return clip("inset(-30% 100% -30% -10%)");
    case "curtain":
      return { clipPath: ["inset(100% 0% 0% 0%)", "inset(0% 0% 0% 0%)"], opacity: ["1", "1"] };
    case "unveil":
      return { clipPath: ["inset(0% 0% 100% 0%)", "inset(0% 0% 0% 0%)"], opacity: ["1", "1"] };
    case "pop":
      return { opacity: ["0", "1"], transform: ["scale(0.86)", "scale(1)"] };
    case "deal":
      return { opacity: ["0", "1"], transform: [`translate(0px, ${44 * k}px) scale(0.94)`, "translate(0px, 0px) scale(1)"] };
    case "tilt":
      return {
        opacity: ["0", "1"],
        transform: [
          `perspective(900px) translate3d(0px, ${56 * k}px, 0px) rotateX(${14 * k}deg)`,
          "perspective(900px) translate3d(0px, 0px, 0px) rotateX(0deg)",
        ],
      };
  }
}

const RESIDUE = ["opacity", "transform", "clip-path"];

function clear(node: HTMLElement) {
  for (const property of RESIDUE) node.style.removeProperty(property);
}

/** The element that scrolls this portfolio, or null when the window does. */
function scroller(root: HTMLElement): HTMLElement | null {
  for (let node = root.parentElement; node && node !== document.body && node !== document.documentElement; node = node.parentElement) {
    if (/(auto|scroll)/.test(getComputedStyle(node).overflowY)) return node;
  }
  return null;
}

const clamp = (n: number) => Math.min(1, Math.max(0, n));

export function createMotion(
  root: HTMLElement,
  {
    recipe,
    level,
    onScroll,
    scrollTo,
  }: {
    recipe: Recipe;
    /** "none" keeps navigation and progress but moves nothing. */
    level: "none" | "subtle" | "lively";
    onScroll: (state: ScrollState) => void;
    scrollTo?: (goal: HTMLElement) => boolean;
  },
): Controller {
  const container = scroller(root);
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const moves = level !== "none" && !reduced && "IntersectionObserver" in window;
  const strength = level === "lively" ? 1.35 : 1;

  const targets = new Map<HTMLElement, Target>();
  let tracks: { node: HTMLElement; mode: Track["mode"] }[] = [];
  let frame = 0;
  let dead = false;

  const view = () => {
    if (!container) return { top: 0, bottom: window.innerHeight, height: window.innerHeight };
    const box = container.getBoundingClientRect();
    return { top: box.top, bottom: box.top + container.clientHeight, height: container.clientHeight };
  };

  /** Lets the editor's selection outline follow whatever just moved. */
  const moved = () => root.dispatchEvent(new CustomEvent("pf:moved", { bubbles: true }));

  function countUp(node: HTMLElement, delay: number) {
    const text = node.firstChild;
    const end = Number(node.dataset.count);
    if (!text || !Number.isFinite(end)) return;
    // Writes into the existing text node, which React still owns.
    animate(0, end, { duration: 1.1, delay, ease: EASE, onUpdate: (v) => (text.nodeValue = String(Math.round(v))) });
  }

  function play(node: HTMLElement, target: Target, order: number) {
    const { fx, stagger = 0.07, duration = 0.7 } = target.rule;
    const delay = Math.min(order * stagger, MAX_DELAY);
    const frames = keyframes(fx, strength);
    for (const [property, [first]] of Object.entries(frames)) {
      node.style.setProperty(property === "clipPath" ? "clip-path" : property, first!);
    }
    node.dataset.m = "in";
    target.played = true;
    if (node.dataset.count) countUp(node, delay);
    const controls = animate(node, frames, {
      duration,
      delay,
      ease: fx === "type" ? steps(24) : (target.rule.ease ?? EASE),
    });
    let live = true;
    target.stop = () => {
      live = false;
      controls.stop();
      clear(node);
    };
    // Left-over transforms and clips would override hover effects and cut off
    // shadows. The library writes the final values after resolving, so wait a beat.
    controls.then(() =>
      setTimeout(() => {
        if (!live) return;
        target.stop = undefined;
        clear(node);
        moved();
      }, 60),
    );
  }

  function hold(node: HTMLElement, target: Target) {
    target.stop?.();
    target.stop = undefined;
    target.played = false;
    node.dataset.m = "wait";
  }

  const observer = moves
    ? new IntersectionObserver(
        (entries) => {
          const arriving = entries
            .filter((e) => e.isIntersecting && targets.get(e.target as HTMLElement)?.played === false)
            .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top || a.boundingClientRect.left - b.boundingClientRect.left);
          const order = new Map<Rule, number>();
          for (const entry of arriving) {
            const node = entry.target as HTMLElement;
            const target = targets.get(node)!;
            const n = order.get(target.rule) ?? 0;
            order.set(target.rule, n + 1);
            play(node, target, n);
          }
        },
        { root: container, rootMargin: "0px 0px -7% 0px" },
      )
    : null;

  /** Elements the owner animated by hand in the editor keep their own motion. */
  const claimed = (node: HTMLElement) => {
    if (node.closest("[data-anim]")) return true;
    for (let up = node.parentElement; up && up !== root; up = up.parentElement) if (targets.has(up)) return true;
    return false;
  };

  function register() {
    if (!moves) return;
    for (const node of targets.keys()) {
      if (!node.isConnected) {
        targets.delete(node);
        observer!.unobserve(node);
      }
    }
    const fold = view().bottom;
    for (const rule of recipe.reveal) {
      for (const node of root.querySelectorAll<HTMLElement>(rule.sel)) {
        if (targets.has(node) || (!rule.nested && claimed(node))) continue;
        // Anything already on screen stays as the server drew it: no flash.
        const below = node.getBoundingClientRect().top >= fold - 4;
        targets.set(node, { rule, played: !below });
        node.dataset.m = below ? "wait" : "in";
        observer!.observe(node);
      }
    }
  }

  function collectTracks() {
    tracks = moves
      ? recipe.track.flatMap(({ sel, mode }) => [...root.querySelectorAll<HTMLElement>(sel)].map((node) => ({ node, mode })))
      : [];
  }

  function markCurrent(v: ReturnType<typeof view>, atEnd: boolean) {
    const sections = [...root.querySelectorAll<HTMLElement>("section[id]")];
    if (!sections.length) return;
    const line = v.top + v.height * 0.4;
    let current: HTMLElement | undefined;
    for (const section of sections) if (section.getBoundingClientRect().top <= line) current = section;
    if (atEnd) current = sections[sections.length - 1];
    for (const section of sections) section.toggleAttribute("data-current", section === current);
    for (const link of root.querySelectorAll<HTMLAnchorElement>("[data-pf-nav] a")) {
      const on = !!current && link.getAttribute("href") === `#${current.id}`;
      if (on) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
      if (!on) continue;
      // Keep the active link visible in a sideways-scrolling bar, without moving the page.
      const bar = link.closest<HTMLElement>("[data-pf-nav]")!;
      const list = bar.querySelector<HTMLElement>("ol, ul");
      if (list && list.scrollWidth > list.clientWidth) {
        list.scrollTo({ left: link.offsetLeft - (list.clientWidth - link.offsetWidth) / 2, behavior: moves ? "smooth" : "auto" });
      }
      bar.style.setProperty("--m-nav-y", `${link.offsetTop}px`);
      bar.style.setProperty("--m-nav-h", `${link.offsetHeight}px`);
    }
  }

  function update() {
    frame = 0;
    if (dead) return;
    const v = view();
    root.style.setProperty("--m-view", `${v.height}px`);
    const box = root.getBoundingClientRect();
    const distance = box.height - v.height;
    const progress = distance > 0 ? clamp((v.top - box.top) / distance) : 0;
    const atEnd = distance > 0 && progress > 0.995;
    onScroll({ progress, deep: v.top - box.top > v.height * 0.9 });
    markCurrent(v, atEnd);

    for (const [node, target] of targets) {
      const top = node.getBoundingClientRect().top;
      // Content that has left through the bottom plays again on the way back down.
      if (target.played && top > v.bottom + 40) hold(node, target);
      // The last items cannot clear the trigger margin, so the end of the page releases them.
      else if (!target.played && atEnd && top < v.bottom) play(node, target, 0);
    }

    if (!tracks.length) return;
    root.style.setProperty("--m-page", progress.toFixed(4));
    for (const { node, mode } of tracks) {
      if (!node.isConnected) continue;
      const r = node.getBoundingClientRect();
      if (mode === "through") {
        node.style.setProperty("--m-p", clamp((v.bottom - r.top) / (v.height + r.height)).toFixed(4));
      } else if (mode === "fill") {
        node.style.setProperty("--m-fill", clamp((v.top + v.height * 0.6 - r.top) / r.height).toFixed(4));
      } else if (mode === "exit") {
        node.style.setProperty("--m-exit", clamp((v.top - r.top) / Math.max(r.height, 1)).toFixed(4));
      } else if (mode === "cover") {
        const next = node.nextElementSibling?.getBoundingClientRect();
        const covered = next ? clamp((r.bottom - next.top) / Math.max(r.height, 1)) : 0;
        node.style.setProperty("--m-cover", covered.toFixed(4));
      } else {
        // "stick": pin only after the whole panel has been read.
        node.style.setProperty("--m-top", `${Math.min(0, v.height - node.offsetHeight)}px`);
      }
    }
    moved();
  }

  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(update);
  };

  const onClick = (event: MouseEvent) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return;
    const link = (event.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="#"]');
    const id = link?.getAttribute("href")?.slice(1);
    if (!id) return;
    const goal = root.querySelector<HTMLElement>(`[id="${CSS.escape(id)}"]`);
    if (!goal) return;
    event.preventDefault();
    // A pinned element reports where it is pinned, not where it belongs.
    const pinned = getComputedStyle(goal).position === "sticky";
    if (pinned) goal.style.position = "relative";
    if (!scrollTo?.(goal)) {
      const animate = moves && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      goal.scrollIntoView({ behavior: animate ? "smooth" : "auto", block: "start" });
    }
    if (pinned) goal.style.removeProperty("position");
  };

  const scrollSource: HTMLElement | Window = container ?? window;
  scrollSource.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule);
  root.addEventListener("click", onClick);
  root.addEventListener("toggle", schedule, true);
  const resize = new ResizeObserver(schedule);
  resize.observe(root);
  if (moves) root.dataset.live = "";

  return {
    scan() {
      register();
      collectTracks();
      // On the next frame, never inside the render that asked: update() reports
      // back to React, and doing that from an effect nests renders.
      schedule();
    },
    destroy() {
      dead = true;
      cancelAnimationFrame(frame);
      observer?.disconnect();
      resize.disconnect();
      scrollSource.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      root.removeEventListener("click", onClick);
      root.removeEventListener("toggle", schedule, true);
      for (const [node, target] of targets) {
        target.stop?.();
        delete node.dataset.m;
      }
      targets.clear();
      for (const { node } of tracks) for (const name of ["--m-p", "--m-fill", "--m-exit", "--m-cover", "--m-top"]) node.style.removeProperty(name);
      root.style.removeProperty("--m-page");
      root.style.removeProperty("--m-view");
      delete root.dataset.live;
    },
  };
}
