/**
 * Sunset Scroll: the page's light turns from morning mist through cobalt dusk
 * to navy evening as the reader goes down it, with a pale sun setting. Written
 * for this project; it uses only the product's own colours.
 */
import { backgroundOf, clamp, css, isDark, mix, onScroll, viewport, type Mount, type Rgb } from "./runtime";

const MIST: Rgb = [201, 211, 238];
const COBALT: Rgb = [43, 68, 224];
const NAVY: Rgb = [16, 27, 45];

/** Sky colour at progress `p`. */
export function skyAt(p: number): Rgb {
  return p < 0.55 ? mix(MIST, COBALT, clamp(p / 0.55)) : mix(COBALT, NAVY, clamp((p - 0.55) / 0.45));
}

export const mount: Mount = (root, _target, env) => {
  const holder = document.createElement("div");
  holder.className = "fx-sunset";
  holder.setAttribute("aria-hidden", "true");
  const sky = document.createElement("div");
  holder.append(sky);
  const dark = isDark(backgroundOf(root));
  holder.setAttribute("data-tone", dark ? "dark" : "light");
  // After the sticky chrome, so the page's own first child stays first.
  const chrome = root.querySelector(":scope > .pf-chrome");
  if (chrome) chrome.after(holder);
  else root.prepend(holder);

  const stop = onScroll(() => {
    const view = viewport(root);
    const r = root.getBoundingClientRect();
    const p = clamp((view.top - r.top) / Math.max(1, r.height - view.height));
    const colour = dark ? mix(skyAt(p), MIST, 0.25) : skyAt(p);
    // Light pages are multiplied, so they need far less to stay clean.
    const strength = (0.1 + 0.16 * Math.sin(Math.PI * clamp(p * 0.85 + 0.08))) * env.strength * (dark ? 1 : 0.55);
    sky.style.height = `${view.height}px`;
    sky.style.background = [
      // The sun, sinking toward the lower edge.
      `radial-gradient(circle at 82% ${18 + p * 92}%, ${css(mix([255, 255, 255], MIST, p), dark ? 0.2 : 0.55)} 0, ${css(colour, strength)} 9%, transparent 34%)`,
      `linear-gradient(to top, ${css(colour, strength * 1.5)}, ${css(colour, strength * 0.45)} 45%, transparent 82%)`,
      `linear-gradient(${css(NAVY, p * p * 0.1)}, transparent 55%)`,
    ].join(", ");
  });

  return () => {
    stop();
    holder.remove();
  };
};
