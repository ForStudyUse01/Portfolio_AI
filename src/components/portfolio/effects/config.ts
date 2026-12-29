/**
 * Which visual effects each template uses, and where. Templates know nothing
 * about this file: an effect finds its targets by selector and adds its own
 * layers. Set `enabled: false` to switch one off, or edit `options` to tune it.
 */
import type { TemplateId } from "@/lib/portfolio/schema";

export type EffectId =
  | "glassShatter"
  | "silkPage"
  | "flashlight"
  | "pourScroll"
  | "pondRipple"
  | "photoTrail"
  | "sunsetScroll"
  | "followText"
  | "bookFlip"
  | "liquidGlass";

export interface EffectOptions {
  /** Liquid glass: refract what is behind, a lens over an image, or a lit rim. */
  variant?: "surface" | "lens" | "sheen";
}

export interface EffectUse {
  effect: EffectId;
  /** CSS selector inside the portfolio. `:root` is the portfolio itself. */
  target: string;
  options?: EffectOptions;
  enabled?: boolean;
}

interface Traits {
  /** Needs a mouse or trackpad. Left out on touch screens. */
  pointer?: boolean;
  /** Has a motionless form, safe in the editor and with reduced motion. */
  still?: boolean;
}

export const TRAITS: Record<EffectId, Traits> = {
  glassShatter: {},
  silkPage: { still: true },
  flashlight: { pointer: true },
  pourScroll: {},
  pondRipple: {},
  photoTrail: { pointer: true },
  sunsetScroll: {},
  followText: { pointer: true },
  bookFlip: {},
  liquidGlass: { still: true },
};

const use = (effect: EffectId, target: string, options?: EffectOptions): EffectUse => ({ effect, target, options });

export const TEMPLATE_EFFECTS: Record<TemplateId, EffectUse[]> = {
  swiss: [use("silkPage", ".sw-hero"), use("sunsetScroll", ":root"), use("followText", ".sw-name")],
  obsidian: [
    use("liquidGlass", ".ob-project", { variant: "sheen" }),
    use("liquidGlass", ".ob-project img.pf-shot", { variant: "lens" }),
    use("flashlight", ".ob-hero, .ob-section"),
    use("glassShatter", ".ob-project img.pf-shot"),
  ],
  minimal: [use("pondRipple", ".mn-hero"), use("liquidGlass", ".mn-nav", { variant: "surface" })],
  creative: [
    use("photoTrail", ".cr-hero"),
    use("glassShatter", ".cr-panel .cr-shot img"),
    use("pourScroll", ".cr-section"),
  ],
  brutalist: [
    use("flashlight", ".br-hero"),
    use("liquidGlass", ".br-nav", { variant: "surface" }),
    use("followText", ".br-name"),
  ],
  dossier: [use("bookFlip", ".ds-section .x-entries"), use("silkPage", ".ds-side")],
  timeline: [use("pourScroll", ".tl-section"), use("pondRipple", ".tl-hero")],
  bento: [
    use("liquidGlass", ".bn-tile", { variant: "sheen" }),
    use("liquidGlass", ".bn-projects img.pf-shot", { variant: "lens" }),
    use("glassShatter", ".bn-projects img.pf-shot, .bn-stat"),
  ],
  register: [use("flashlight", ".rg-section"), use("followText", ".rg-name")],
  gallery: [
    use("photoTrail", ".gl-hero"),
    use("pondRipple", ".gl-about, .gl-contact"),
    use("glassShatter", ".gl-work img.pf-shot"),
  ],
  poster: [use("followText", ".ps-name"), use("sunsetScroll", ":root")],
  letter: [use("bookFlip", ".lt-experience .x-entries"), use("silkPage", ".lt-hero")],
  chapters: [use("pourScroll", ".ch-panel:not(.ch-hero)"), use("sunsetScroll", ":root")],
  journal: [use("bookFlip", ".jr-projects .x-projects"), use("flashlight", ".jr-hero, .jr-section")],
  signal: [use("flashlight", ".st-hero")],
  pressbook: [use("silkPage", ".st-hero")],
  "field-journal": [use("liquidGlass", ".co-project .pf-shot", { variant: "lens" })],
  "title-sequence": [use("flashlight", ".co-hero")],
  daylight: [use("liquidGlass", ".co-project", { variant: "sheen" })],
  blueprint: [
    use("liquidGlass", ".bp-data > div", { variant: "sheen" }),
    use("liquidGlass", ".bp-part img.pf-shot", { variant: "lens" }),
    use("flashlight", ".bp-sheet"),
  ],
};

export interface Conditions {
  motion: "none" | "subtle" | "lively";
  editable: boolean;
  reduced: boolean;
  finePointer: boolean;
}

/** The effects to run for a template under the visitor's conditions. */
export function effectsFor(template: TemplateId, { motion, editable, reduced, finePointer }: Conditions): EffectUse[] {
  // The owner turned motion off: the page stays as designed.
  if (motion === "none") return [];
  return TEMPLATE_EFFECTS[template].filter(({ effect, enabled }) => {
    if (enabled === false) return false;
    const traits = TRAITS[effect];
    if (!finePointer && traits.pointer) return false;
    // The editor must stay still so that Select to Edit hits what it shows.
    return editable || reduced ? Boolean(traits.still) : true;
  });
}
