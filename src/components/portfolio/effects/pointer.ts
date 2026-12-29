/** One delegated listener also covers newly revealed projects and buttons. */
export function mountPointer(root: HTMLElement, strength: number) {
  const ring = document.createElement("span");
  ring.className = "pf-pointer";
  ring.setAttribute("aria-hidden", "true");
  // Keep viewport coordinates even inside a transformed preview or a modal.
  (root.closest("dialog") ?? document.body).append(ring);
  root.dataset.pointer = "";
  let magnet: HTMLElement | null = null;
  let frame = 0;

  function release() {
    magnet?.style.removeProperty("--pull-x");
    magnet?.style.removeProperty("--pull-y");
    magnet = null;
  }

  function clear() {
    cancelAnimationFrame(frame);
    release();
    delete ring.dataset.mode;
  }

  function move(event: PointerEvent) {
    const target = event.target;
    if (!(target instanceof Element) || event.pointerType === "touch" || event.buttons ||
        target.closest("dialog[open] .pf-gallery-stage, .pf-gallery dialog, input, textarea, select, [contenteditable]")) {
      clear();
      return;
    }
    const { clientX, clientY } = event;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const button = target.closest<HTMLElement>(".pf-button, .pf-gallery > button, .pf-top");
      if (button !== magnet) release();
      magnet = button;
      if (button) {
        const box = button.getBoundingClientRect();
        // Bound displacement even on wide custom CTAs.
        const pull = (delta: number) => Math.max(-7, Math.min(7, delta * .16)) * strength + "px";
        button.style.setProperty("--pull-x", pull(clientX - box.left - box.width / 2));
        button.style.setProperty("--pull-y", pull(clientY - box.top - box.height / 2));
      }
      const mode = button ? "button" : target.closest("a, button, summary") ? "link" :
        target.closest(".pf-shot, .pf-cover, .mn-frame, .cr-shot") ? "media" : "idle";
      ring.style.transform = "translate3d(" + clientX + "px," + clientY + "px,0)";
      if (ring.dataset.mode !== mode) ring.dataset.mode = mode;
    });
  }

  const events = new AbortController();
  const options = { signal: events.signal, passive: true };
  root.addEventListener("pointermove", move, options);
  for (const name of ["pointerleave", "pointercancel", "pointerdown"]) root.addEventListener(name, clear, options);
  window.addEventListener("blur", clear, options);
  window.addEventListener("keydown", clear, options);
  window.addEventListener("scroll", clear, { ...options, capture: true });
  return () => {
    events.abort();
    clear();
    ring.remove();
    delete root.dataset.pointer;
  };
}
