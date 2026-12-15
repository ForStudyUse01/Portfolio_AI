/**
 * Pour Scroll: as a section arrives, the colour of the one above pours down
 * into its top margin in uneven, rounded runs. Written for this project: a
 * search found no existing component for it. It stays inside the section's
 * padding, so it never covers text.
 */
import { accentOf, backgroundOf, clamp, css, layer, mix, onScroll, viewport, watch, type Mount } from "./runtime";

const RUNS = [
  { at: 0.12, width: 0.045, depth: 0.75 },
  { at: 0.38, width: 0.07, depth: 1 },
  { at: 0.67, width: 0.035, depth: 0.55 },
  { at: 0.86, width: 0.06, depth: 0.85 },
];

/** The lower edge of the liquid at progress `p`, never deeper than `depth`. */
export function pourPath(width: number, depth: number, p: number): string {
  const level = depth * 0.28 * Math.min(1, p * 2);
  let path = `M0 0H${width}`;
  for (let x = width; x >= -8; x -= 8) {
    const u = x / width;
    const wave = Math.sin(u * 11 + p * 5) * level * 0.28 + Math.sin(u * 23 - p * 3) * level * 0.12;
    const run = RUNS.reduce((most, r) => Math.max(most, Math.exp(-(((u - r.at) / r.width) ** 2)) * r.depth), 0);
    const y = clamp(level + wave + run * depth * 0.65 * p * p, 0, depth);
    path += `L${Math.max(0, x)} ${y.toFixed(1)}`;
  }
  return `${path}L0 0Z`;
}

const SVG = "http://www.w3.org/2000/svg";

export const mount: Mount = (root, target, env) =>
  watch(root, target, (section) => {
    const above = section.previousElementSibling as HTMLElement | null;
    if (!above) return;
    const room = parseFloat(getComputedStyle(section).paddingTop) - 6;
    if (room < 18) return;
    const depth = Math.min(room, 84) * (0.7 + 0.3 * env.strength);

    const own = backgroundOf(section);
    let colour = backgroundOf(above);
    // Same colour on both sides: pour a tint of the accent instead.
    if (colour.every((v, i) => Math.abs(v - own[i]!) < 6)) colour = mix(own, accentOf(section), 0.18);

    const box = layer(section, "pour");
    box.style.height = `${depth}px`;
    const svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("width", "100%");
    svg.setAttribute("height", String(depth));
    const path = document.createElementNS(SVG, "path");
    path.style.fill = css(colour);
    svg.append(path);
    box.append(svg);

    let drawn = "";
    const stop = onScroll(() => {
      const view = viewport(root);
      const top = section.getBoundingClientRect().top - view.top;
      const p = clamp((view.height - top) / (view.height * 0.65));
      const width = box.clientWidth;
      const key = `${width} ${p.toFixed(3)}`;
      if (!width || key === drawn) return;
      drawn = key;
      path.setAttribute("d", pourPath(width, depth, p));
    });
    return () => {
      stop();
      box.remove();
    };
  });
