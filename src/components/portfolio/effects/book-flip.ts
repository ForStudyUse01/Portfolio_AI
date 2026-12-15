/**
 * Book Flip: a list of roles or projects read as a book, one page at a time,
 * with a soft page turn. The fold geometry is in ./page-curl (from StPageFlip,
 * MIT). The entries stay where React put them; they are only stacked and
 * clipped, and the reader can switch back to the full list.
 */
import { curl, type Point } from "./page-curl";
import { watch, type Mount } from "./runtime";

const DURATION = 850;
const polygon = (points: Point[]) => `polygon(${points.map((p) => `${p.x.toFixed(1)}px ${p.y.toFixed(1)}px`).join(", ")})`;

function button(label: string) {
  const el = document.createElement("button");
  el.type = "button";
  el.textContent = label;
  return el;
}

export const mount: Mount = (root, target) =>
  watch(root, target, (book) => {
    const pages = () => [...book.children].filter((el): el is HTMLElement => el instanceof HTMLElement && !el.classList.contains("fx-layer"));
    if (pages().length < 2) return;

    let current = 0;
    let frame = 0;
    let asList = false;

    const flap = document.createElement("li");
    flap.className = "fx-layer fx-flap";
    flap.setAttribute("aria-hidden", "true");

    const controls = document.createElement("div");
    controls.className = "fx-book-controls";
    const back = button("Previous page");
    const forward = button("Next page");
    const list = button("Show all");
    list.setAttribute("data-list", "");
    const count = document.createElement("span");
    count.setAttribute("aria-live", "polite");
    controls.append(back, count, forward, list);

    const settle = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      flap.style.display = "none";
      pages().forEach((page, i) => {
        page.style.clipPath = "";
        page.style.zIndex = "";
        page.toggleAttribute("data-fx-current", !asList && i === current);
      });
      count.textContent = `${current + 1} of ${pages().length}`;
      back.disabled = current === 0;
      forward.disabled = current === pages().length - 1;
    };

    const turn = (step: number) => {
      const all = pages();
      const goal = current + step;
      if (asList || goal < 0 || goal >= all.length) return;
      if (frame) settle();
      // Turning back is the same turn played in reverse on the earlier page.
      const top = step > 0 ? current : goal;
      const upper = all[top]!;
      const lower = all[top + 1]!;
      const width = book.clientWidth;
      const height = book.clientHeight;
      current = goal;
      count.textContent = `${current + 1} of ${all.length}`;

      upper.setAttribute("data-fx-current", "");
      lower.setAttribute("data-fx-current", "");
      upper.style.zIndex = "1";
      lower.style.zIndex = "2";
      flap.style.width = `${width}px`;
      flap.style.height = `${height}px`;
      const start = performance.now();

      const tick = (now: number) => {
        const raw = Math.min(1, (now - start) / DURATION);
        const eased = raw < 0.5 ? 2 * raw * raw : 1 - (-2 * raw + 2) ** 2 / 2;
        const t = step > 0 ? eased : 1 - eased;
        const fold = curl(width, height, {
          x: width - 2 * width * t - 1,
          y: height - Math.sin(Math.PI * t) * Math.min(height * 0.28, 90) - 1,
        });
        if (fold) {
          // The next page shows only where the corner has been lifted.
          lower.style.clipPath = polygon(fold.under);
          flap.style.display = "block";
          flap.style.transform = `translate(${fold.corner.x}px, ${fold.corner.y}px) rotate(${fold.angle}rad)`;
          flap.style.clipPath = polygon(fold.flap);
          // Where the fold is, so that its shading falls there.
          flap.style.setProperty("--fx-fold", `${Math.max(...fold.flap.map((p) => p.x)).toFixed(1)}px`);
        } else {
          lower.style.clipPath = t < 0.5 ? "inset(0 0 0 100%)" : "";
          flap.style.display = "none";
        }
        if (raw < 1) frame = requestAnimationFrame(tick);
        else settle();
      };
      frame = requestAnimationFrame(tick);
    };

    const click = (event: MouseEvent) => {
      const pressed = (event.target as HTMLElement).closest("button");
      if (pressed === back) turn(-1);
      else if (pressed === forward) turn(1);
      else if (pressed === list) {
        asList = !asList;
        book.toggleAttribute("data-fx-book", !asList);
        list.textContent = asList ? "Show as book" : "Show all";
        controls.toggleAttribute("data-list", asList);
        settle();
      }
    };

    let touch: number | null = null;
    const down = (event: PointerEvent) => {
      touch = event.pointerType === "mouse" ? null : event.clientX;
    };
    const up = (event: PointerEvent) => {
      if (touch !== null && Math.abs(event.clientX - touch) > 50) turn(event.clientX < touch ? 1 : -1);
      touch = null;
    };
    const keys = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") turn(1);
      else if (event.key === "ArrowLeft") turn(-1);
    };

    book.setAttribute("data-fx-book", "");
    book.append(flap);
    book.after(controls);
    controls.addEventListener("click", click);
    controls.addEventListener("keydown", keys);
    book.addEventListener("pointerdown", down);
    book.addEventListener("pointerup", up);
    settle();

    return () => {
      cancelAnimationFrame(frame);
      controls.remove();
      flap.remove();
      book.removeEventListener("pointerdown", down);
      book.removeEventListener("pointerup", up);
      book.removeAttribute("data-fx-book");
      for (const page of pages()) {
        page.removeAttribute("data-fx-current");
        page.style.clipPath = page.style.zIndex = "";
      }
    };
  });
