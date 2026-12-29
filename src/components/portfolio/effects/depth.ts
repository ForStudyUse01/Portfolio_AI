import { loop, onVisible, watch } from "./runtime";
import { ringPose } from "./sculpture";

function spin(svg: Element, strength: number) {
  const rings = svg.querySelectorAll("circle");
  let phase = 0;
  let last = 0;
  const animation = loop((now) => {
    if (now - last >= 32) {
      phase += Math.min(50, now - last) * strength * 0.00024;
      last = now;
      rings.forEach((ring, i) => {
        const pose = ringPose(i, phase);
        ring.setAttribute("transform", pose.transform);
        ring.setAttribute("opacity", String(pose.opacity));
      });
    }
    return true;
  });
  const disconnect = onVisible(svg, (visible) => visible ? animation.start() : animation.stop());
  return () => {
    disconnect();
    animation.stop();
    rings.forEach((ring, i) => {
      const pose = ringPose(i, 0);
      ring.setAttribute("transform", pose.transform);
      ring.setAttribute("opacity", String(pose.opacity));
    });
  };
}

function tilt(el: HTMLElement, strength: number) {
  const clamp = (v: number) => Math.max(-1, Math.min(1, v));
  let frame = 0;
  function move(event: PointerEvent) {
    if (event.pointerType === "touch") return;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const x = clamp(2 * (event.clientX - r.left) / r.width - 1);
      const y = clamp(2 * (event.clientY - r.top) / r.height - 1);
      el.style.setProperty("--depth-x", -y * strength * 7 + "deg");
      el.style.setProperty("--depth-y", x * strength * 9 + "deg");
      el.style.setProperty("--depth-shadow", -x * 12 + "px " + (14 - y * 8) + "px");
    });
  }
  function reset() {
    cancelAnimationFrame(frame);
    for (const name of ["--depth-x", "--depth-y", "--depth-shadow"]) el.style.removeProperty(name);
  }
  el.setAttribute("data-depth-media", "");
  el.addEventListener("pointermove", move);
  el.addEventListener("pointerleave", reset);
  el.addEventListener("pointercancel", reset);
  return () => {
    reset();
    el.removeAttribute("data-depth-media");
    el.removeEventListener("pointermove", move);
    el.removeEventListener("pointerleave", reset);
    el.removeEventListener("pointercancel", reset);
  };
}

export function mountDepth(root: HTMLElement, pointer: boolean, strength: number) {
  const stopSpin = watch(root, "[data-sculpture]", (el) => spin(el, strength));
  const stopTilt = pointer
    ? watch(root, ".pf-shot, .pf-cover, .pf-avatar, .mn-frame, .cr-shot", (el) => tilt(el, strength))
    : undefined;
  return () => {
    stopSpin();
    stopTilt?.();
  };
}
