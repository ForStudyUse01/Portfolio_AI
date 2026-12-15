/**
 * Photo Trail: the owner's project images left along the pointer's path,
 * behind the text.
 *
 * The distance threshold, momentum and stacking order are ported from
 * ImageTrail in Fancy Components by Daniel Petho (component by Khoa Phan),
 * MIT, https://github.com/danielpetho/fancy. See ./LICENSES.md.
 */
import { layer, watch, type Mount } from "./runtime";

const THRESHOLD = 90;
const INTENSITY = 0.3;
const SLOTS = 8;

export const mount: Mount = (root, target, env) => {
  if (env.works.length === 0) return () => {};
  return watch(root, target, (host) => {
    const box = layer(host, "trail");
    let items: HTMLElement[] = [];
    let next = 0;
    let order = 0;
    let last: { x: number; y: number } | null = null;
    const smooth = { x: 0, y: 0 };

    // Images are only requested once the pointer actually comes here.
    const build = () =>
      Array.from({ length: SLOTS }, (_, i) => {
        const work = env.works[i % env.works.length]!;
        const item = document.createElement("span");
        item.className = "fx-trail-item";
        if (work.image) {
          const img = new Image();
          img.src = work.image;
          img.alt = "";
          img.addEventListener("error", () => item.replaceChildren(plate(work.title, i)));
          item.append(img);
        } else {
          item.append(plate(work.title, i));
        }
        box.append(item);
        return item;
      });

    const move = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      const r = box.getBoundingClientRect();
      const x = event.clientX - r.left;
      const y = event.clientY - r.top;
      if (!last) {
        last = { x, y };
        Object.assign(smooth, last);
        items = items.length ? items : build();
        return;
      }
      smooth.x += (x - smooth.x) * INTENSITY;
      smooth.y += (y - smooth.y) * INTENSITY;
      if (Math.hypot(x - last.x, y - last.y) < THRESHOLD) return;
      last = { x, y };
      const item = items[next]!;
      next = (next + 1) % items.length;
      item.style.zIndex = String(++order);
      const hw = item.offsetWidth / 2;
      const hh = item.offsetHeight / 2;
      const tilt = ((next % 2 ? 1 : -1) * 4 * env.strength).toFixed(1);
      item.getAnimations().forEach((a) => a.cancel());
      item.animate(
        [
          { transform: `translate(${smooth.x - hw}px, ${smooth.y - hh}px) rotate(0deg) scale(0.6)`, opacity: 0 },
          { transform: `translate(${x - hw}px, ${y - hh}px) rotate(${tilt}deg) scale(1)`, opacity: 0.92, offset: 0.25 },
          { transform: `translate(${x - hw}px, ${y - hh}px) rotate(${tilt}deg) scale(1)`, opacity: 0.92, offset: 0.65 },
          { transform: `translate(${x - hw}px, ${y - hh + 24}px) rotate(${tilt}deg) scale(0.9)`, opacity: 0 },
        ],
        { duration: 1100, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
      );
    };
    const leave = () => {
      last = null;
    };
    host.addEventListener("pointermove", move, { passive: true });
    host.addEventListener("pointerleave", leave);
    return () => {
      host.removeEventListener("pointermove", move);
      host.removeEventListener("pointerleave", leave);
      box.remove();
    };
  });
};

/** Stands in for a project without an image: its name on a plate. */
function plate(title: string, i: number) {
  const el = document.createElement("span");
  el.className = `fx-plate fx-plate-${i % 3}`;
  el.textContent = title;
  return el;
}
