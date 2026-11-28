import type { CSSProperties } from "react";
import type { ElementStyle, FontPair, Theme } from "@/lib/portfolio/schema";

type Vars = CSSProperties & Record<`--${string}`, string | number>;

/** Black or white, whichever reads better on the colour. */
export function readableInk(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance > 0.19 ? "#111418" : "#f6f7f8";
}

const FONT_VARS: Record<Exclude<FontPair, "template">, [string, string]> = {
  grotesk: ["var(--font-bricolage)", "var(--font-instrument)"],
  editorial: ["var(--font-fraunces)", "var(--font-newsreader)"],
  geometric: ["var(--font-space)", "var(--font-manrope)"],
  humanist: ["var(--font-manrope)", "var(--font-plex)"],
  technical: ["var(--font-jetbrains)", "var(--font-plex)"],
};

export const FONT_PAIR_LABELS: Record<FontPair, string> = {
  template: "Template default",
  grotesk: "Grotesk",
  editorial: "Editorial serif",
  geometric: "Geometric",
  humanist: "Humanist",
  technical: "Technical mono",
};

export function themeVars(theme: Theme): Vars {
  const vars: Vars = {
    "--pf-density": theme.density === "compact" ? 0.7 : theme.density === "airy" ? 1.35 : 1,
  };
  if (theme.fontPair !== "template") {
    const [display, body] = FONT_VARS[theme.fontPair];
    vars["--pf-display"] = `${display}, sans-serif`;
    vars["--pf-body"] = `${body}, sans-serif`;
  }
  if (theme.accent) {
    vars["--pf-accent"] = theme.accent;
    vars["--pf-on-accent"] = readableInk(theme.accent);
  }
  if (theme.background) {
    vars["--pf-bg"] = theme.background;
    vars["--pf-ink"] = readableInk(theme.background);
  }
  return vars;
}

const LEAF = /\.(heading|description|title|body|cta|avatar)$/;
const FONT = {
  display: "var(--pf-display)",
  body: "var(--pf-body)",
  serif: "var(--font-newsreader), Georgia, serif",
  mono: "var(--font-jetbrains), monospace",
} as const;

/** Turns validated style data into inline variables and data attributes. No raw CSS is accepted. */
export function resolveStyle(id: string, style: ElementStyle | undefined) {
  const vars: Vars = {};
  const data: Record<`data-${string}`, string> = {};
  if (!style) return { style: vars, data };

  if (style.fontScale) vars[LEAF.test(id) ? "--s" : "--ss"] = style.fontScale;
  if (style.weight) {
    vars["--w"] = style.weight;
    vars.fontWeight = style.weight;
  }
  if (style.font) {
    vars.fontFamily = FONT[style.font];
    vars["--pf-display"] = FONT[style.font === "body" ? "body" : style.font];
  }
  if (style.italic !== undefined) vars.fontStyle = style.italic ? "italic" : "normal";
  if (style.tracking) vars.letterSpacing = { tight: "-0.03em", normal: "0", wide: "0.06em" }[style.tracking];
  if (style.align) {
    vars.textAlign = style.align;
    data["data-align"] = style.align;
  }
  if (style.background) {
    const ink = style.textColor ?? readableInk(style.background);
    vars.backgroundColor = style.background;
    vars["--pf-bg"] = style.background;
    vars["--pf-ink"] = ink;
    vars.color = ink;
    data["data-filled"] = "true";
  }
  if (style.textColor) {
    vars.color = style.textColor;
    vars["--pf-ink"] = style.textColor;
    vars["--pf-text"] = style.textColor;
  }
  if (style.padding) data["data-pad"] = style.padding;
  if (style.corners) data["data-corners"] = style.corners;
  if (style.columns) data["data-columns"] = String(style.columns);
  if (style.variant && style.variant !== "default") data["data-variant"] = style.variant;
  if (style.animation && style.animation !== "none") data["data-anim"] = style.animation;
  if (style.width) data["data-width"] = style.width;
  return { style: vars, data };
}
