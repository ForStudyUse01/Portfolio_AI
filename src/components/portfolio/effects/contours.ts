import { loop, onScroll, onVisible, watch } from "./runtime";

const ns = "http://www.w3.org/2000/svg";
const clamp = (n: number) => Math.max(0, Math.min(1, n));

/** Interpolate a fan of contour lines only while the input is changing. */
export function mountContours(root: HTMLElement, pointer: boolean, strength: number) {
  return watch(root, "header.pf-section, header.ds-id", (hero) => {
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 1000 600");
    svg.setAttribute("preserveAspectRatio", "none");
    svg.setAttribute("aria-hidden", "true");
    svg.classList.add("pf-contours");
    const paths = Array.from({ length: 24 }, () => {
      const path = document.createElementNS(ns, "path");
      path.setAttribute("vector-effect", "non-scaling-stroke");
      svg.append(path);
      return path;
    });
    hero.dataset.contours = "";
    hero.append(svg);
    let visible = false;
    let x = .68, y = .46, scroll = 0;
    let tx = x, ty = y, travel = 0;
    function draw() {
      const cx = 640 + (x - .5) * 360 * strength;
      const cy = 370 + ((y - .5) * 370 - scroll * 190) * strength;
      paths.forEach((path, i) => {
        const end = 175 + i * 11;
        path.setAttribute("d", `M-20 ${520 + i * 9} C300 ${210 + i * 22} ${cx - 220} ${cy + i * 12} ${cx} ${cy + i * 5} S940 ${end - 200} 1030 ${end}`);
      });
    }
    const frames = loop(() => {
      x += (tx - x) * .105;
      y += (ty - y) * .105;
      scroll += (travel - scroll) * .14;
      draw();
      return Math.abs(tx - x) + Math.abs(ty - y) + Math.abs(travel - scroll) > .001;
    });
    const update = () => {
      if (!visible) return;
      const rect = hero.getBoundingClientRect();
      travel = clamp(-rect.top / Math.max(1, rect.height));
      frames.start();
    };
    const move = (event: PointerEvent) => {
      if (!visible || event.pointerType === "touch") return;
      const r = hero.getBoundingClientRect();
      tx = clamp((event.clientX - r.left) / Math.max(1, r.width));
      ty = clamp((event.clientY - r.top) / Math.max(1, r.height));
      frames.start();
    };
    const reset = () => {
      tx = .68;
      ty = .46;
      if (visible) frames.start();
    };
    draw();
    const stopScroll = onScroll(update);
    const stopVisibility = onVisible(hero, (active) => {
      visible = active;
      if (active) update();
      else frames.stop();
    });
    if (pointer) {
      hero.addEventListener("pointermove", move);
      hero.addEventListener("pointerleave", reset);
    }
    return () => {
      stopScroll();
      stopVisibility();
      frames.stop();
      hero.removeEventListener("pointermove", move);
      hero.removeEventListener("pointerleave", reset);
      svg.remove();
      delete hero.dataset.contours;
    };
  });
}
