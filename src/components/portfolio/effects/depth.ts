import { clamp, loop, onScroll, onVisible, viewport, watch } from "./runtime";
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

function animateScene(scene: HTMLElement, pointer: boolean, strength: number) {
  let visible = false;
  let yaw = 0;
  let pitch = 0;
  let targetYaw = 0;
  let targetPitch = 0;
  let scrollTurn = 0;
  let targetScroll = 0;

  const animation = loop(() => {
    yaw += (targetYaw - yaw) * .15;
    pitch += (targetPitch - pitch) * .15;
    scrollTurn += (targetScroll - scrollTurn) * .18;
    scene.style.setProperty("--scene-yaw", (yaw + scrollTurn).toFixed(2) + "deg");
    scene.style.setProperty("--scene-pitch", (pitch - scrollTurn / 3).toFixed(2) + "deg");
    scene.style.setProperty("--scene-lift", (Math.abs(scrollTurn) * .55).toFixed(2) + "px");
    return Math.abs(targetYaw - yaw) + Math.abs(targetPitch - pitch) + Math.abs(targetScroll - scrollTurn) > .08;
  });

  function scroll() {
    if (!visible) return;
    const bounds = scene.getBoundingClientRect();
    const view = viewport(scene);
    const progress = clamp((view.top + view.height * .52 - bounds.top) / Math.max(1, bounds.height));
    targetScroll = (progress - .35) * 30 * strength;
    animation.start();
  }

  function move(event: PointerEvent) {
    if (!visible || event.pointerType === "touch") return;
    const bounds = scene.getBoundingClientRect();
    const x = clamp((event.clientX - bounds.left) / Math.max(1, bounds.width)) - .5;
    const y = clamp((event.clientY - bounds.top) / Math.max(1, bounds.height)) - .5;
    targetYaw = x * 32 * strength;
    targetPitch = -y * 24 * strength;
    animation.start();
  }

  function reset() {
    targetYaw = 0;
    targetPitch = 0;
    if (visible) animation.start();
  }

  const stopScroll = onScroll(scroll);
  const stopVisible = onVisible(scene, next => {
    visible = next;
    if (next) scroll();
    else animation.stop();
  });
  if (pointer) {
    scene.addEventListener("pointermove", move, { passive: true });
    scene.addEventListener("pointerleave", reset);
    scene.addEventListener("pointercancel", reset);
  }
  return () => {
    stopScroll();
    stopVisible();
    animation.stop();
    scene.removeEventListener("pointermove", move);
    scene.removeEventListener("pointerleave", reset);
    scene.removeEventListener("pointercancel", reset);
    for (const property of ["--scene-yaw", "--scene-pitch", "--scene-lift"]) scene.style.removeProperty(property);
  };
}

export function mountDepth(root: HTMLElement, pointer: boolean, strength: number) {
  const stopScenes = watch(root, "[data-depth-scene]", scene => animateScene(scene, pointer, strength));
  const stopSpin = watch(root, "[data-sculpture]", (el) => spin(el, strength));
  const stopTilt = pointer
    ? watch(root, ".pf-shot, .pf-cover, .pf-avatar, .mn-frame, .cr-shot", (el) => tilt(el, strength))
    : undefined;
  return () => {
    stopScenes();
    stopSpin();
    stopTilt?.();
  };
}
