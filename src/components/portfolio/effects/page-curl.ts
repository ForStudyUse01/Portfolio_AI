/**
 * Soft page-turn geometry: where the fold falls as a page corner is dragged.
 *
 * Ported from FlipCalculation and Helper in StPageFlip by Nodlik, MIT,
 * https://github.com/Nodlik/StPageFlip, reduced to the case used here: one
 * page, turned forward by its bottom corner. See ./LICENSES.md.
 */
export interface Point {
  x: number;
  y: number;
}

export interface Curl {
  /** The part of the next page uncovered, in page coordinates. */
  under: Point[];
  /** The folded-over flap, in its own coordinates. */
  flap: Point[];
  corner: Point;
  angle: number;
  /** 0 to 1. */
  progress: number;
}

const distance = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y);

function within(p: Point | null, width: number, height: number): Point | null {
  return p && p.x >= -1 && p.x <= width + 1 && p.y >= -1 && p.y <= height + 1 ? p : null;
}

function cross(a: Point, b: Point, c: Point, d: Point): Point | null {
  const A1 = a.y - b.y;
  const A2 = c.y - d.y;
  const B1 = b.x - a.x;
  const B2 = d.x - c.x;
  const C1 = a.x * b.y - b.x * a.y;
  const C2 = c.x * d.y - d.x * c.y;
  const x = -((C1 * B2 - C2 * B1) / (A1 * B2 - A2 * B1));
  const y = -((A1 * C2 - A2 * C1) / (A1 * B2 - A2 * B1));
  return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
}

function limit(centre: Point, radius: number, p: Point): Point {
  const far = distance(centre, p);
  if (far <= radius) return p;
  return { x: centre.x + ((p.x - centre.x) / far) * radius, y: centre.y + ((p.y - centre.y) / far) * radius };
}

const rotate = (p: Point, angle: number): Point => ({
  x: p.x * Math.cos(angle) + p.y * Math.sin(angle),
  y: p.y * Math.cos(angle) - p.x * Math.sin(angle),
});

/** `to` is where the bottom right corner of the page has been dragged. */
export function curl(width: number, height: number, to: Point): Curl | null {
  let pos = to;
  let angle = 0;
  let rect!: Record<"topLeft" | "topRight" | "bottomLeft" | "bottomRight", Point>;

  const update = () => {
    const left = width - pos.x + 1;
    const top = height - pos.y;
    let a = 2 * Math.acos(left / Math.hypot(top, left));
    if (top < 0) a = -a;
    angle = -a;
    const at = (x: number, y: number): Point => {
      const r = rotate({ x, y }, angle);
      return { x: r.x + pos.x, y: r.y + pos.y };
    };
    rect = { topLeft: at(0, -height), topRight: at(width, -height), bottomLeft: at(0, 0), bottomRight: at(width, 0) };
  };

  update();
  // The corner cannot move further from the spine than the paper allows.
  const bound = limit({ x: 0, y: height }, width, pos);
  if (bound !== pos) {
    pos = bound;
    update();
  }
  if (rect.topRight.x <= 0) {
    const held = limit({ x: 0, y: 0 }, Math.hypot(width, height), rect.bottomLeft);
    if (held !== rect.bottomLeft) {
      pos = held;
      update();
    }
  }
  const flat = Math.abs(Math.PI + angle);
  if (!Number.isFinite(angle) || flat < 0.003 || (Math.abs(pos.x - width) < 1 && Math.abs(pos.y - height) < 1)) return null;

  const topEdge = within(cross(rect.topLeft, rect.topRight, { x: 0, y: 0 }, { x: width, y: 0 }), width, height);
  const side = within(cross(pos, rect.topLeft, { x: width, y: 0 }, { x: width, y: height }), width, height);
  const bottomEdge = within(cross(rect.bottomLeft, rect.bottomRight, { x: 0, y: height }, { x: width, y: height }), width, height);

  const flapArea = [rect.topLeft, topEdge, side, bottomEdge, rect.bottomLeft].filter((p): p is Point => p !== null);

  const under: (Point | null)[] = [topEdge];
  if (topEdge) under.push({ x: width, y: 0 });
  under.push({ x: width, y: height });
  if (side && (!topEdge || distance(side, topEdge) >= 10)) under.push(side);
  under.push(bottomEdge, topEdge);

  const corner = rect.topLeft;
  return {
    under: under.filter((p): p is Point => p !== null),
    flap: flapArea.map((p) => rotate({ x: p.x - corner.x, y: p.y - corner.y }, -angle)),
    corner,
    angle: -angle,
    progress: Math.min(1, Math.abs((pos.x - width) / (2 * width))),
  };
}
