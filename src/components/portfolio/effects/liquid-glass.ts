/**
 * Liquid Glass: three restrained glass treatments.
 *
 * surface: a bar that bends what scrolls behind it (Chromium; others blur).
 * lens:    a drop of glass that follows the pointer across an image.
 * sheen:   a lit rim and a moving reflection on a card.
 *
 * The SVG filter and displacement map follow liquid-glass-web-react by Pallav
 * Agarwal, MIT, https://github.com/PallavAg/liquid-glass-web-react.
 * See ./LICENSES.md.
 */
import { mapUrl } from "./displacement-map";
import { layer, watch, type Cleanup, type Mount } from "./runtime";

const NS = "http://www.w3.org/2000/svg";
let serial = 0;

const node = (name: string, attrs: Record<string, string | number>) => {
  const el = document.createElementNS(NS, name);
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, String(value));
  return el;
};

/** neutral grey, then the map placed over it, then displacement of the source. */
function filter(scale: number) {
  const id = `fx-glass-${++serial}`;
  const svg = node("svg", { width: 0, height: 0, "aria-hidden": "true", class: "fx-defs" });
  const f = node("filter", { id, x: 0, y: 0, filterUnits: "userSpaceOnUse", primitiveUnits: "userSpaceOnUse", "color-interpolation-filters": "sRGB" });
  const image = node("feImage", { preserveAspectRatio: "none", result: "raw" });
  f.append(
    node("feFlood", { "flood-color": "rgb(128,128,128)", result: "neutral" }),
    image,
    node("feComposite", { in: "raw", in2: "neutral", operator: "over", result: "map" }),
    node("feDisplacementMap", { in: "SourceGraphic", in2: "map", scale, xChannelSelector: "R", yChannelSelector: "G" }),
  );
  svg.append(f);
  const size = (width: number, height: number) => {
    f.setAttribute("width", String(width));
    f.setAttribute("height", String(height));
  };
  const place = (x: number, y: number, width: number, height: number) => {
    for (const [key, value] of Object.entries({ x, y, width, height })) image.setAttribute(key, String(value));
  };
  return { id, svg, image, size, place };
}

/** Normalized radial wave with no displacement outside the footprint. */
export function waveStrength(radius: number) {
  return Math.sin(radius * 17) * Math.max(0, 1 - radius) ** 1.4;
}

/** A radial displacement texture. Neutral edges leave the surrounding image intact. */
function waveMap() {
  const canvas = document.createElement("canvas");
  const size = 192;
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const image = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x + .5) * 2 / size - 1;
      const dy = (y + .5) * 2 / size - 1;
      const radius = Math.hypot(dx, dy);
      const amplitude = waveStrength(radius);
      const offset = 4 * (y * size + x);
      image.data[offset] = 128 + 126 * amplitude * dx / radius;
      image.data[offset + 1] = 128 + 126 * amplitude * dy / radius;
      image.data[offset + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas.toDataURL();
}

export function mountRipples(root: HTMLElement, strength: number): Cleanup {
  const wave = filter(0);
  const displacement = wave.svg.querySelector("feDisplacementMap")!;
  let active: HTMLElement | null = null;
  let original = "";
  let frame = 0, start = 0, x = 0, y = 0, radius = 0;
  function clear() {
    cancelAnimationFrame(frame);
    frame = 0;
    if (active) active.style.filter = original;
    active = null;
  }
  function draw(now: number) {
    if (!active) return;
    const age = Math.max(0, (now - start) / 680);
    if (age >= 1) return clear();
    const size = radius * (1 + 1.8 * Math.sqrt(age));
    wave.place(x - size / 2, y - size / 2, size, size);
    displacement.setAttribute("scale", String(40 * strength * (1 - age) ** 2));
    frame = requestAnimationFrame(draw);
  }
  function disturb(event: PointerEvent) {
    if (!(event.target instanceof Element)) return;
    const image = event.target.closest<HTMLElement>("img.pf-shot, .mn-frame, .cr-shot");
    if (!image || !root.contains(image) || image.closest("dialog")) return;
    if (!wave.svg.isConnected) {
      const url = waveMap();
      if (!url) return;
      wave.image.setAttribute("href", url);
      root.append(wave.svg);
    }
    if (active !== image) {
      clear();
      active = image;
      original = image.style.filter;
      image.style.filter = "url(#" + wave.id + ")";
    }
    const box = image.getBoundingClientRect();
    const width = image.offsetWidth, height = image.offsetHeight;
    if (!box.width || !box.height) return clear();
    wave.size(width, height);
    radius = Math.min(220, width * .58, height * .85);
    x = (event.clientX - box.left) * width / box.width;
    y = (event.clientY - box.top) * height / box.height;
    start = performance.now();
    if (!frame) frame = requestAnimationFrame(draw);
  }
  const events = new AbortController();
  const options = { passive: true, signal: events.signal };
  root.addEventListener("pointermove", disturb, options);
  root.addEventListener("pointerdown", disturb, options);
  root.addEventListener("pointercancel", clear, options);
  return () => {
    events.abort();
    clear();
    wave.svg.remove();
  };
}

function surface(root: HTMLElement, bar: HTMLElement): Cleanup {
  bar.setAttribute("data-fx-glass", "surface");
  // Only Chromium applies an SVG filter to a backdrop; elsewhere the CSS blur stays.
  const bends = /Chrome\//.test(navigator.userAgent);
  if (!bends) return () => bar.removeAttribute("data-fx-glass");
  const glass = filter(-38);
  root.append(glass.svg);
  const resize = new ResizeObserver(() => {
    const width = bar.offsetWidth;
    const height = bar.offsetHeight;
    if (!width || !height) return;
    glass.size(width, height);
    glass.place(0, 0, width, height);
    glass.image.setAttribute("href", mapUrl({ width, height, radius: height / 3, depth: Math.min(22, height / 2) }));
    bar.style.setProperty("--fx-glass", `url(#${glass.id}) blur(8px) saturate(1.5)`);
  });
  resize.observe(bar);
  return () => {
    resize.disconnect();
    glass.svg.remove();
    bar.removeAttribute("data-fx-glass");
    bar.style.removeProperty("--fx-glass");
  };
}

function lens(root: HTMLElement, image: HTMLElement, strength: number): Cleanup {
  const glass = filter(-44 * strength);
  const diameter = 132;
  let made = false;
  const move = (event: PointerEvent) => {
    if (event.pointerType === "touch") return;
    if (!made) {
      made = true;
      root.append(glass.svg);
      glass.image.setAttribute("href", mapUrl({ width: diameter, height: diameter, radius: diameter / 2, depth: 34 }));
    }
    const r = image.getBoundingClientRect();
    glass.size(r.width, r.height);
    glass.place(event.clientX - r.left - diameter / 2, event.clientY - r.top - diameter / 2, diameter, diameter);
    image.style.filter = `url(#${glass.id})`;
  };
  const leave = () => {
    image.style.filter = "";
  };
  image.addEventListener("pointermove", move, { passive: true });
  image.addEventListener("pointerleave", leave);
  return () => {
    image.removeEventListener("pointermove", move);
    image.removeEventListener("pointerleave", leave);
    leave();
    glass.svg.remove();
  };
}

function sheen(card: HTMLElement, still: boolean): Cleanup {
  const shine = layer(card, "sheen", "above");
  const move = (event: PointerEvent) => {
    const r = shine.getBoundingClientRect();
    shine.style.setProperty("--fx-x", `${event.clientX - r.left}px`);
    shine.style.setProperty("--fx-y", `${event.clientY - r.top}px`);
  };
  if (!still) card.addEventListener("pointermove", move, { passive: true });
  return () => {
    card.removeEventListener("pointermove", move);
    shine.remove();
  };
}

export const mount: Mount = (root, target, env, { variant = "sheen" }) =>
  watch(root, target, (el) => {
    if (variant === "surface") return surface(root, el);
    if (variant === "sheen") return sheen(el, env.still);
    // The lens only exists to follow a pointer.
    return env.still ? undefined : lens(root, el, env.strength);
  });
