/**
 * Glass Shatter: images assemble out of glass shards as they arrive, and other
 * targets shed a pane that breaks away.
 *
 * The polygon splitting and drawing approach follows shatter.js by Pnal, MIT,
 * https://github.com/devPnal/shatter-js. It is rewritten to run both ways, to
 * carry the real image, and to scroll with the page. See ./LICENSES.md.
 */
import { loop, onVisible, watch, type Mount } from "./runtime";

interface Point {
  x: number;
  y: number;
}

/** Cuts a convex polygon along a random line through its bounds. */
function split(poly: Point[], random: () => number): [Point[], Point[]] | null {
  const xs = poly.map((p) => p.x);
  const ys = poly.map((p) => p.y);
  const cx = Math.min(...xs) + (0.3 + random() * 0.4) * (Math.max(...xs) - Math.min(...xs));
  const cy = Math.min(...ys) + (0.3 + random() * 0.4) * (Math.max(...ys) - Math.min(...ys));
  const angle = random() * Math.PI;
  const nx = Math.cos(angle);
  const ny = Math.sin(angle);
  const a: Point[] = [];
  const b: Point[] = [];
  poly.forEach((current, i) => {
    const next = poly[(i + 1) % poly.length]!;
    const here = (current.x - cx) * nx + (current.y - cy) * ny;
    const there = (next.x - cx) * nx + (next.y - cy) * ny;
    (here >= 0 ? a : b).push(current);
    if (here * there < 0) {
      const t = here / (here - there);
      const cut = { x: current.x + t * (next.x - current.x), y: current.y + t * (next.y - current.y) };
      a.push(cut);
      b.push(cut);
    }
  });
  return a.length >= 3 && b.length >= 3 ? [a, b] : null;
}

const area = (poly: Point[]) =>
  Math.abs(poly.reduce((sum, p, i) => {
    const q = poly[(i + 1) % poly.length]!;
    return sum + p.x * q.y - q.x * p.y;
  }, 0)) / 2;

export function shards(width: number, height: number, count: number, random = Math.random) {
  const polys: Point[][] = [[{ x: 0, y: 0 }, { x: width, y: 0 }, { x: width, y: height }, { x: 0, y: height }]];
  for (let tries = 0; polys.length < count && tries < count * 4; tries++) {
    // Always break the largest piece, so no slab survives next to splinters.
    let largest = 0;
    for (let i = 1; i < polys.length; i++) if (area(polys[i]!) > area(polys[largest]!)) largest = i;
    const pair = split(polys[largest]!, random);
    if (pair) polys.splice(largest, 1, ...pair);
  }
  return polys.map((points) => ({
    points,
    cx: points.reduce((s, p) => s + p.x, 0) / points.length,
    cy: points.reduce((s, p) => s + p.y, 0) / points.length,
  }));
}

const PAD = 90;
const DURATION = 1150;

function play(root: HTMLElement, el: HTMLElement, strength: number, done: () => void) {
  const image = el instanceof HTMLImageElement && el.naturalWidth > 0 ? el : null;
  const width = el.offsetWidth;
  const height = el.offsetHeight;
  const canvas = document.createElement("canvas");
  const g = canvas.getContext("2d");
  if (!g || width < 20 || height < 20) return done();

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = (width + PAD * 2) * dpr;
  canvas.height = (height + PAD * 2) * dpr;
  canvas.className = "fx-shards";
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.width = `${width + PAD * 2}px`;
  canvas.style.height = `${height + PAD * 2}px`;
  root.setAttribute("data-fx-host", "");
  if (getComputedStyle(root).position === "static") root.setAttribute("data-fx-rel", "");
  root.append(canvas);

  // The image's visible part, matching `object-fit: cover`.
  const cover = image ? Math.max(width / image.naturalWidth, height / image.naturalHeight) : 1;
  const sw = image ? width / cover : 0;
  const sh = image ? height / cover : 0;

  const pieces = shards(width, height, Math.min(34, Math.max(9, Math.round((width * height) / 5200)))).map((piece) => {
    const dx = piece.cx - width / 2;
    const dy = piece.cy - height / 2;
    const far = Math.hypot(dx, dy) || 1;
    const force = (30 + Math.random() * 60) * strength;
    return { ...piece, dx: (dx / far) * force, dy: (dy / far) * force + 14, turn: (Math.random() - 0.5) * 0.9 * strength, delay: Math.random() * 0.25 };
  });

  const start = performance.now();
  const frames = loop((now) => {
    const t = Math.min(1, (now - start) / DURATION);
    const a = el.getBoundingClientRect();
    const b = root.getBoundingClientRect();
    canvas.style.transform = `translate(${a.left - b.left - PAD}px, ${a.top - b.top - PAD}px)`;
    g.setTransform(dpr, 0, 0, dpr, PAD * dpr, PAD * dpr);
    g.clearRect(-PAD, -PAD, width + PAD * 2, height + PAD * 2);

    for (const piece of pieces) {
      const local = Math.min(1, Math.max(0, (t - piece.delay) / (1 - piece.delay)));
      // Images fly in and lock together; panes fly out and fade.
      const away = image ? (1 - local) ** 3 : local ** 2;
      g.save();
      g.globalAlpha = image ? Math.min(1, local * 2.5) : 1 - local;
      g.translate(piece.cx + piece.dx * away, piece.cy + piece.dy * away);
      g.rotate(piece.turn * away);
      g.beginPath();
      piece.points.forEach((p, i) => g[i ? "lineTo" : "moveTo"](p.x - piece.cx, p.y - piece.cy));
      g.closePath();
      g.save();
      g.clip();
      if (image) {
        g.drawImage(image, (image.naturalWidth - sw) / 2, (image.naturalHeight - sh) / 2, sw, sh, -piece.cx, -piece.cy, width, height);
      } else {
        g.fillStyle = "rgb(222 230 246 / 0.78)";
        g.fillRect(-piece.cx, -piece.cy, width, height);
      }
      // A band of light that crosses each shard as it turns.
      const glint = g.createLinearGradient(-width / 4, -height / 4, width / 4, height / 4);
      glint.addColorStop(Math.min(0.9, local * 0.8), "rgb(255 255 255 / 0)");
      glint.addColorStop(Math.min(0.95, local * 0.8 + 0.1), `rgb(255 255 255 / ${0.45 * (1 - local)})`);
      glint.addColorStop(1, "rgb(255 255 255 / 0)");
      g.fillStyle = glint;
      g.fillRect(-width, -height, width * 2, height * 2);
      g.restore();
      g.strokeStyle = `rgb(255 255 255 / ${image ? 0.9 * (1 - local) : 0.9})`;
      g.lineWidth = 1.2;
      g.stroke();
      g.restore();
    }
    if (t < 1) return true;
    canvas.remove();
    done();
    return false;
  });
  frames.start();
  return () => {
    frames.stop();
    canvas.remove();
  };
}

export const mount: Mount = (root, target, env) =>
  watch(root, target, (el) => {
    // Anything already on screen is left alone: hiding it now would blink.
    if (el.getBoundingClientRect().top < window.innerHeight) return;
    const isImage = el instanceof HTMLImageElement;
    if (isImage) {
      el.loading = "eager";
      el.setAttribute("data-fx-wait", "");
    }
    let stop: (() => void) | void;
    const show = () => el.removeAttribute("data-fx-wait");
    const unseen = onVisible(
      el,
      (on) => {
        if (!on) return;
        unseen();
        stop = play(root, el, env.strength, show);
      },
      0.35,
    );
    return () => {
      unseen();
      stop?.();
      show();
    };
  });
