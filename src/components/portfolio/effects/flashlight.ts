/**
 * Flashlight Mode: a soft lamp that follows the pointer. On dark surfaces it
 * lights what it passes; on light ones the surroundings dim a little.
 *
 * Tracking follows the Spotlight component of Motion-Primitives by ibelick,
 * MIT, https://github.com/ibelick/motion-primitives. See ./LICENSES.md.
 */
import { backgroundOf, isDark, layer, loop, watch, type Mount } from "./runtime";

export const mount: Mount = (root, target, env) =>
  watch(root, target, (host) => {
    const lamp = layer(host, "lamp", "above");
    lamp.setAttribute("data-tone", isDark(backgroundOf(host)) ? "dark" : "light");
    lamp.style.setProperty("--fx-strength", String(env.strength));

    const goal = { x: 0, y: 0 };
    const at = { x: 0, y: 0 };
    let lit = false;
    const frames = loop(() => {
      at.x += (goal.x - at.x) * 0.16;
      at.y += (goal.y - at.y) * 0.16;
      lamp.style.setProperty("--fx-x", `${at.x}px`);
      lamp.style.setProperty("--fx-y", `${at.y}px`);
      return Math.abs(goal.x - at.x) + Math.abs(goal.y - at.y) > 0.5;
    });

    const move = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      const r = lamp.getBoundingClientRect();
      goal.x = event.clientX - r.left;
      goal.y = event.clientY - r.top;
      if (!lit) {
        // Start under the pointer rather than sweeping in from a corner.
        Object.assign(at, goal);
        lit = true;
        lamp.setAttribute("data-lit", "");
      }
      frames.start();
    };
    const leave = () => {
      lit = false;
      lamp.removeAttribute("data-lit");
    };
    host.addEventListener("pointermove", move, { passive: true });
    host.addEventListener("pointerleave", leave);
    return () => {
      frames.stop();
      host.removeEventListener("pointermove", move);
      host.removeEventListener("pointerleave", leave);
      lamp.remove();
    };
  });
