import { accentOf, css } from "./runtime";

/** Bounded pool, no permanent animation loop and no input interception. */
export function mountTrail(root: HTMLElement, strength: number) {
  const host = document.createElement("span");
  host.className = "pf-trail";
  host.setAttribute("aria-hidden", "true");
  host.style.color = css(accentOf(root));
  (root.closest("dialog") ?? document.body).append(host);
  const dots = Array.from({ length: 14 }, () => host.appendChild(document.createElement("i")));
  let cursor = 0, x = 0, y = 0, last = -Infinity;
  const clear = () => {
    host.getAnimations({ subtree: true }).forEach(animation => animation.cancel());
    last = -Infinity;
  };
  const move = (event: PointerEvent) => {
    if (event.pointerType === "touch" || event.buttons ||
        (event.target instanceof Element && event.target.closest("input, textarea, select, .pf-gallery dialog, [contenteditable]"))) return;
    const now = performance.now();
    const { clientX, clientY } = event;
    if (now - last < 14 || (now - last < 100 && Math.hypot(clientX - x, clientY - y) < 6)) return;
    x = clientX;
    y = clientY;
    last = now;
    const dot = dots[cursor++ % dots.length]!;
    dot.getAnimations().forEach(animation => animation.cancel());
    dot.style.translate = x + "px " + y + "px";
    dot.animate([{ opacity: .8 * strength, scale: 1 }, { opacity: 0, scale: .08, transform: "translateY(7px)" }],
      { duration: 280 * strength, easing: "ease-out" });
  };
  const events = new AbortController();
  const options = { signal: events.signal, passive: true };
  root.addEventListener("pointermove", move, options);
  root.addEventListener("pointerdown", clear, options);
  window.addEventListener("blur", clear, options);
  window.addEventListener("keydown", clear, options);
  window.addEventListener("scroll", clear, { ...options, capture: true });
  return () => {
    events.abort();
    clear();
    host.remove();
  };
}
