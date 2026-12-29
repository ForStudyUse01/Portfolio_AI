/**
 * The motion identity of each template: what is revealed, how, at what pace, and
 * which parts follow the scroll position. Layout-specific motion that CSS can
 * drive from `--m-*` lives in motion.css.
 */
import type { TemplateId } from "@/lib/portfolio/schema";

export type Fx =
  | "fade"
  | "drift"
  | "rise"
  | "left"
  | "right"
  | "sweep-left"
  | "sweep-right"
  | "mask"
  | "wipe"
  | "type"
  | "curtain"
  | "unveil"
  | "pop"
  | "deal"
  | "tilt";

export interface Rule {
  sel: string;
  fx: Fx;
  /** Seconds between items that arrive together. */
  stagger?: number;
  duration?: number;
  ease?: [number, number, number, number];
  /** Also animate inside an element that is itself revealed. */
  nested?: boolean;
}

export interface Track {
  sel: string;
  /**
   * through: --m-p, 0 entering from below to 1 leaving above.
   * fill: --m-fill, how far the reading line has travelled down the element.
   * exit: --m-exit, how far the element has scrolled off the top.
   * cover: --m-cover, how much the next sibling overlaps it.
   * stick: --m-top, the sticky offset that lets a tall panel be read first.
   */
  mode: "through" | "fill" | "exit" | "cover" | "stick";
}

export interface Recipe {
  reveal: Rule[];
  track: Track[];
}

const SLOW: [number, number, number, number] = [0.16, 0.84, 0.2, 1];
const CRISP: [number, number, number, number] = [0.3, 0.9, 0.3, 1];
/** Gives a card a small, single overshoot. */
const SETTLE: [number, number, number, number] = [0.26, 1.24, 0.4, 1];

export const RECIPES: Record<TemplateId, Recipe> = {
  // Premium Editorial: slow masked type, curtains over images, left and right pacing.
  swiss: {
    reveal: [
      { sel: ".sw-grid > h2", fx: "mask", duration: 1, ease: SLOW },
      { sel: ".sw-project .pf-shot", fx: "curtain", duration: 1.2, ease: SLOW, nested: true },
      { sel: ".sw-project h3", fx: "mask", duration: 1.1, ease: SLOW },
      { sel: ".sw-project-text > p, .sw-project-text > ul", fx: "drift", stagger: 0.12, duration: 0.9 },
      { sel: ".sw-lede p, .sw-about p", fx: "rise", stagger: 0.16, duration: 1, ease: SLOW },
      { sel: ".sw-row, .sw-line", fx: "right", stagger: 0.12, duration: 0.9, ease: SLOW },
      { sel: ".sw-contact li", fx: "mask", stagger: 0.1, duration: 0.9, ease: SLOW },
    ],
    track: [
      { sel: ".sw-hero", mode: "exit" },
      { sel: ".sw-section, .sw-project", mode: "through" },
    ],
  },
  // Interactive 3D: content arrives on a tilting plane, in step with the laptop.
  obsidian: {
    reveal: [
      { sel: ".ob-title", fx: "wipe", duration: 0.8 },
      { sel: ".ob-project", fx: "tilt", stagger: 0.14, duration: 0.95 },
      { sel: ".ob-skill", fx: "pop", stagger: 0.1 },
      { sel: ".ob-lede p, .ob-about p", fx: "rise", stagger: 0.12, duration: 0.9 },
      { sel: ".ob-row", fx: "tilt", stagger: 0.1, duration: 0.8 },
      { sel: ".ob-contact li", fx: "rise", stagger: 0.06 },
    ],
    track: [
      { sel: ".ob-hero", mode: "exit" },
      { sel: ".ob-section", mode: "through" },
    ],
  },
  // Modern Minimal: short, even steps. Nothing travels far.
  minimal: {
    reveal: [
      { sel: ".mn-section h2", fx: "drift", duration: 0.4, ease: CRISP },
      { sel: ".mn-project", fx: "rise", stagger: 0.09, duration: 0.5, ease: CRISP },
      { sel: ".mn-skill, .mn-entry", fx: "drift", stagger: 0.06, duration: 0.45, ease: CRISP },
      { sel: ".mn-section .pf-prose p, .mn-section li, .mn-contact li", fx: "drift", stagger: 0.05, duration: 0.45, ease: CRISP },
    ],
    track: [],
  },
  // Creative Showcase: huge headings slide in, panels deal onto a stack.
  creative: {
    reveal: [
      { sel: ".cr-section h2", fx: "sweep-left", duration: 0.9 },
      { sel: ".cr-panel .cr-shot", fx: "curtain", duration: 1, nested: true },
      { sel: ".cr-panel-text > *", fx: "rise", stagger: 0.1, duration: 0.8 },
      { sel: ".cr-lede p, .cr-about p", fx: "mask", stagger: 0.14, duration: 0.9 },
      { sel: ".cr-skill", fx: "sweep-right", stagger: 0.12, duration: 0.8 },
      { sel: ".cr-item", fx: "rise", stagger: 0.12 },
      { sel: ".cr-contact li", fx: "sweep-left", stagger: 0.12, duration: 0.8 },
    ],
    track: [
      { sel: ".cr-hero", mode: "exit" },
      { sel: ".cr-panel", mode: "cover" },
      { sel: ".cr-panel", mode: "through" },
    ],
  },
  // Dark Technical: output typed in steps, chips that tick on one by one.
  brutalist: {
    reveal: [
      { sel: ".br-title", fx: "type", duration: 0.7 },
      { sel: ".br-lede p, .br-section > .pf-wrap > .pf-prose p", fx: "type", stagger: 0.2, duration: 0.9 },
      { sel: ".br-skill .pf-tech li", fx: "pop", stagger: 0.045, duration: 0.35 },
      { sel: ".br-skill dt", fx: "type", duration: 0.5 },
      { sel: ".br-project", fx: "wipe", stagger: 0.14, duration: 0.65 },
      { sel: ".br-entry", fx: "left", stagger: 0.12, duration: 0.55, ease: CRISP },
      { sel: ".br-line, .br-contact li", fx: "type", stagger: 0.1, duration: 0.6 },
    ],
    track: [
      { sel: ".br-hero", mode: "exit" },
      { sel: ".br-section", mode: "through" },
    ],
  },
  // Sidebar Résumé: calm entries from the right, toward the fixed sidebar.
  dossier: {
    reveal: [
      { sel: ".ds-section h2", fx: "wipe", duration: 0.6 },
      { sel: ".ds-section .x-entry", fx: "right", stagger: 0.12, duration: 0.6 },
      { sel: ".ds-section .x-project, .ds-section .x-skill, .ds-section .x-list > li", fx: "rise", stagger: 0.09, duration: 0.55 },
      { sel: ".ds-section .x-about p, .ds-section .x-lede p, .ds-section .x-contact li", fx: "drift", stagger: 0.08 },
    ],
    track: [{ sel: ".ds-section .x-entries", mode: "fill" }],
  },
  // Career Timeline: cards swing off the rail as the line reaches them.
  timeline: {
    reveal: [
      { sel: ".tl-section > h2", fx: "left", duration: 0.6 },
      { sel: ".tl-section .x-entry", fx: "right", stagger: 0.16, duration: 0.75 },
      { sel: ".tl-section .x-project", fx: "right", stagger: 0.14, duration: 0.7 },
      { sel: ".tl-section .x-skill, .tl-section .x-list > li, .tl-section .x-contact li", fx: "rise", stagger: 0.08 },
      { sel: ".tl-section .x-about p, .tl-section .x-lede p", fx: "rise", stagger: 0.12 },
    ],
    track: [{ sel: ".tl-track", mode: "fill" }],
  },
  // Bento Board: tiles settle into place at different moments.
  bento: {
    reveal: [
      { sel: ".bn-tile:not(.bn-hero):not(.bn-projects)", fx: "deal", stagger: 0.14, duration: 0.7, ease: SETTLE },
      { sel: ".bn-projects > h2", fx: "rise", duration: 0.5 },
      { sel: ".bn-projects .x-project", fx: "deal", stagger: 0.11, duration: 0.65, ease: SETTLE },
      { sel: ".bn-stat", fx: "deal", stagger: 0.12, duration: 0.6, ease: SETTLE },
      { sel: ".bn-stat b", fx: "fade", stagger: 0.12, nested: true },
      { sel: ".bn-tile .x-items li", fx: "pop", stagger: 0.04, duration: 0.35, nested: true },
    ],
    track: [],
  },
  // Project Index: rows are ruled in one after another and numbers roll up.
  register: {
    reveal: [
      { sel: ".rg-section h2", fx: "mask", duration: 0.6, ease: CRISP },
      { sel: ".rg-section .x-project", fx: "wipe", stagger: 0.12, duration: 0.7 },
      { sel: ".rg-section .x-skill, .rg-section .x-entry, .rg-section .x-list > li", fx: "rise", stagger: 0.07, duration: 0.5 },
      { sel: ".rg-section .x-about p, .rg-section .x-lede p, .rg-section .x-contact li", fx: "mask", stagger: 0.08, duration: 0.6 },
    ],
    track: [{ sel: ".rg-hero", mode: "exit" }],
  },
  // Image Gallery: works are unmasked from the top, captions follow.
  gallery: {
    reveal: [
      { sel: ".gl-section h2", fx: "mask", duration: 0.9, ease: SLOW },
      { sel: ".gl-work", fx: "unveil", stagger: 0.18, duration: 1.1, ease: SLOW },
      { sel: ".gl-work .x-project-text > *", fx: "drift", stagger: 0.08, nested: true },
      { sel: ".gl-section:not(.gl-projects) .x-body li, .gl-section .x-skill", fx: "drift", stagger: 0.07 },
      { sel: ".gl-section .x-about p, .gl-section .x-lede p", fx: "rise", stagger: 0.14, duration: 0.9, ease: SLOW },
    ],
    track: [
      { sel: ".gl-hero", mode: "exit" },
      { sel: ".gl-projects", mode: "through" },
      { sel: ".gl-work", mode: "through" },
    ],
  },
  // Cobalt Poster: type crosses the page from alternating sides.
  poster: {
    reveal: [
      { sel: ".ps-section:nth-of-type(odd) h2", fx: "sweep-left", duration: 0.75, ease: CRISP },
      { sel: ".ps-section:nth-of-type(even) h2", fx: "sweep-right", duration: 0.75, ease: CRISP },
      { sel: ".ps-section .x-project h3", fx: "mask", duration: 0.8, ease: CRISP },
      { sel: ".ps-section .x-project p, .ps-section .x-project .pf-tech, .ps-section .pf-project-links", fx: "rise", stagger: 0.08 },
      { sel: ".ps-section .pf-shot", fx: "curtain", duration: 0.9 },
      { sel: ".ps-section .x-skill, .ps-section .x-entry, .ps-section .x-list > li", fx: "wipe", stagger: 0.1, duration: 0.65 },
      { sel: ".ps-section .x-about p, .ps-section .x-lede p", fx: "mask", stagger: 0.12, duration: 0.8 },
      { sel: ".ps-section .x-contact li", fx: "sweep-left", stagger: 0.1, duration: 0.7 },
    ],
    track: [
      { sel: ".ps-hero", mode: "exit" },
      { sel: ".ps-band", mode: "through" },
      { sel: ".ps-section", mode: "through" },
    ],
  },
  // Open Letter: ink appears line by line, slowly.
  letter: {
    reveal: [
      { sel: ".lt-section h2", fx: "wipe", duration: 1.1, ease: SLOW },
      { sel: ".lt-section .x-about p, .lt-section .x-lede p", fx: "drift", stagger: 0.22, duration: 1.3, ease: SLOW },
      { sel: ".lt-section .x-project, .lt-section .x-entry, .lt-section .x-skill, .lt-section .x-list > li, .lt-section .x-contact li", fx: "drift", stagger: 0.14, duration: 1.1, ease: SLOW },
    ],
    track: [
      { sel: ".lt-sheet", mode: "fill" },
      { sel: ".lt-sheet", mode: "through" },
    ],
  },
  // Full-Screen Chapters: panels pin and slide over each other.
  chapters: {
    reveal: [
      { sel: ".ch-number", fx: "sweep-left", duration: 0.9 },
      { sel: ".ch-panel h2", fx: "mask", duration: 0.9 },
      { sel: ".ch-panel .x-project", fx: "deal", stagger: 0.16, duration: 0.8 },
      { sel: ".ch-panel .x-entry, .ch-panel .x-skill, .ch-panel .x-list > li", fx: "rise", stagger: 0.12 },
      { sel: ".ch-panel .x-about p, .ch-panel .x-lede p, .ch-panel .x-contact li", fx: "mask", stagger: 0.14, duration: 0.9 },
    ],
    track: [
      { sel: ".ch-panel", mode: "stick" },
      { sel: ".ch-panel", mode: "cover" },
      { sel: ".ch-hero", mode: "exit" },
    ],
  },
  // Research Paper: restrained. Rules draw under headings, figures are unveiled.
  journal: {
    reveal: [
      { sel: ".jr-section h2", fx: "wipe", duration: 0.7 },
      { sel: ".jr-section .pf-shot", fx: "unveil", duration: 0.9, nested: true },
      { sel: ".jr-section .x-project", fx: "drift", stagger: 0.12, duration: 0.7 },
      { sel: ".jr-section .x-about p, .jr-section .x-lede p, .jr-section .x-entry, .jr-section .x-skill, .jr-section .x-list > li", fx: "drift", stagger: 0.07, duration: 0.6 },
    ],
    track: [],
  },
  // Spec Sheet: frames are drafted, then their rows are filled in.
  signal: {
    reveal: [{ sel: ".st-section h2", fx: "sweep-left", duration: 0.6, ease: CRISP }],
    track: [],
  },
  pressbook: {
    reveal: [{ sel: ".st-section h2", fx: "mask", duration: 0.75, ease: SLOW }],
    track: [],
  },
  "field-journal": {
    reveal: [{ sel: ".co-project", fx: "mask", duration: .78, stagger: .1 }],
    track: [],
  },
  "title-sequence": {
    reveal: [{ sel: ".co-project", fx: "curtain", duration: .95, ease: SLOW }],
    track: [{ sel: ".co-hero", mode: "exit" }],
  },
  daylight: {
    reveal: [{ sel: ".co-project", fx: "rise", duration: .64, stagger: .12 }],
    track: [],
  },
  blueprint: {
    reveal: [
      { sel: ".bp-part", fx: "wipe", stagger: 0.12, duration: 0.75, ease: CRISP },
      { sel: ".bp-part .x-skill, .bp-part .x-entry, .bp-part .x-list > li", fx: "left", stagger: 0.11, duration: 0.5, nested: true },
      { sel: ".bp-part .x-project", fx: "pop", stagger: 0.14, duration: 0.55, nested: true },
      { sel: ".bp-data > div", fx: "wipe", stagger: 0.1, duration: 0.5 },
      { sel: ".bp-data dd", fx: "fade", stagger: 0.1, nested: true },
    ],
    track: [{ sel: ".bp-sheet", mode: "through" }],
  },
};
