/**
 * Follow Text: letters of a heading lean toward and lift away from the pointer.
 *
 * The per-letter proximity falloff follows TextCursorProximity in Fancy
 * Components by Daniel Petho, MIT, https://github.com/danielpetho/fancy.
 * Here the letters are a copy laid over the heading, so the real text stays
 * whole for editing, search and screen readers. See ./LICENSES.md.
 */
import { accentOf, css, loop, mix, toRgb, watch, type Mount } from "./runtime";

const RADIUS = 130;

export const mount: Mount = (root, target, env) =>
  watch(root, target, (heading) => {
    const area = heading.closest<HTMLElement>(".pf-section") ?? heading;
    let copy: HTMLElement | null = null;
    let letters: { el: HTMLElement; x: number; y: number; now: number }[] = [];
    let pointer: { x: number; y: number } | null = null;
    let ink = toRgb("#101b2d")!;
    let accent = ink;

    const build = () => {
      ink = toRgb(getComputedStyle(heading).color) ?? ink;
      accent = accentOf(heading);
      // On a surface painted in the accent, tint toward navy or white instead.
      if (css(accent) === css(ink)) accent = mix(ink, [147, 166, 255], 0.8);
      heading.setAttribute("data-fx-host", "");
      if (getComputedStyle(heading).position === "static") heading.setAttribute("data-fx-rel", "");

      // Each letter is placed exactly where the browser set the real one, so
      // wrapping, kerning and alignment cannot differ.
      const origin = heading.getBoundingClientRect();
      const range = document.createRange();
      const texts = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
      const placed: { char: string; left: number; top: number; width: number; height: number }[] = [];
      for (let node = texts.nextNode(); node; node = texts.nextNode()) {
        let at = 0;
        for (const char of node.textContent ?? "") {
          range.setStart(node, at);
          at += char.length;
          range.setEnd(node, at);
          if (!char.trim()) continue;
          const r = range.getBoundingClientRect();
          placed.push({ char, left: r.left - origin.left - heading.clientLeft, top: r.top - origin.top - heading.clientTop, width: r.width, height: r.height });
        }
      }

      copy = document.createElement("span");
      copy.className = "fx-follow";
      copy.setAttribute("aria-hidden", "true");
      copy.style.color = css(ink);
      letters = placed.map(({ char, left, top, width, height }) => {
        const el = document.createElement("span");
        el.textContent = char;
        Object.assign(el.style, { left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px`, lineHeight: `${height}px` });
        copy!.append(el);
        return { el, x: left + width / 2, y: top + height / 2, now: 0 };
      });
      heading.append(copy);
      heading.setAttribute("data-fx-following", "");
    };

    const drop = () => {
      heading.removeAttribute("data-fx-following");
      copy?.remove();
      copy = null;
      letters = [];
    };

    const frames = loop(() => {
      if (!copy) return false;
      const box = copy.getBoundingClientRect();
      let moving = false;
      for (const letter of letters) {
        const dx = pointer ? pointer.x - box.left - letter.x : 0;
        const dy = pointer ? pointer.y - box.top - letter.y : 0;
        const goal = pointer ? Math.exp(-((Math.hypot(dx, dy) / (RADIUS / 2)) ** 2) / 2) : 0;
        letter.now += (goal - letter.now) * 0.14;
        if (Math.abs(goal - letter.now) > 0.004) moving = true;
        const f = letter.now * env.strength;
        letter.el.style.transform = `translate(${(f * Math.max(-1, Math.min(1, dx / RADIUS)) * 10).toFixed(2)}px, ${(f * -12).toFixed(2)}px) scale(${(1 + f * 0.09).toFixed(3)})`;
        letter.el.style.color = f > 0.02 ? css(mix(ink, accent, f)) : "";
      }
      // Once every letter is home again, hand back to the real text.
      if (!pointer && !moving) drop();
      return moving;
    });

    const move = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      if (!copy) build();
      pointer = { x: event.clientX, y: event.clientY };
      frames.start();
    };
    const leave = () => {
      pointer = null;
      frames.start();
    };
    area.addEventListener("pointermove", move, { passive: true });
    area.addEventListener("pointerleave", leave);
    return () => {
      frames.stop();
      area.removeEventListener("pointermove", move);
      area.removeEventListener("pointerleave", leave);
      drop();
    };
  });
