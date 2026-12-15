/**
 * The refraction map of a rounded glass shape: red moves pixels sideways,
 * green up and down, 128 leaves them where they are.
 *
 * Adapted from liquid-glass-web-react by Pallav Agarwal, MIT,
 * https://github.com/PallavAg/liquid-glass-web-react (without its dome, splay
 * and baked highlight options). See ./LICENSES.md.
 */
export interface Lens {
  width: number;
  height: number;
  radius: number;
  /** Width of the bending band at the rim, in pixels. */
  depth: number;
}

function erf(x: number): number {
  const sign = Math.sign(x);
  const a = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * a);
  const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-a * a);
  return sign * y;
}

/** Signed distance to a rounded rectangle, from positive offsets off its centre. */
function sdf(x: number, y: number, hw: number, hh: number, r: number): number {
  const dx = x - hw + r;
  const dy = y - hh + r;
  const outside = Math.hypot(Math.max(0, dx), Math.max(0, dy));
  return outside + Math.min(0, Math.max(dx, dy)) - r;
}

export function displacementMap({ width, height, radius, depth }: Lens, size = 128): Uint8ClampedArray {
  const half = size >> 1;
  const data = new Uint8ClampedArray(size * size * 4);
  const hw = width / 2;
  const hh = height / 2;
  const corner = Math.min(radius, hw, hh);
  const innerW = Math.max(0, hw - depth);
  const innerH = Math.max(0, hh - depth);
  const innerR = Math.max(0, Math.min(radius, innerW, innerH));
  const falloff = depth > 0 ? 1 / (depth * Math.SQRT2) : 1e6;

  // Four-fold symmetry: compute one quadrant and mirror it.
  for (let row = 0; row < half; row++) {
    const ay = hh - (row + 0.5) * (height / size);
    for (let col = 0; col < half; col++) {
      const ax = hw - (col + 0.5) * (width / size);
      const inside = sdf(ax, ay, hw, hh, corner) < 0;
      const fall = inside ? 0.5 * (1 + erf(sdf(ax, ay, innerW, innerH, innerR) * falloff)) : 0;
      const x = 0.5 * Math.min(1, ax / hw) * fall;
      const y = 0.5 * Math.min(1, ay / hh) * fall;
      for (const [r, c, sx, sy] of [
        [row, col, 1, 1],
        [row, size - 1 - col, -1, 1],
        [size - 1 - row, col, 1, -1],
        [size - 1 - row, size - 1 - col, -1, -1],
      ] as const) {
        const i = (r * size + c) * 4;
        data[i] = inside ? Math.round((0.5 + sx * x) * 255) : 128;
        data[i + 1] = inside ? Math.round((0.5 + sy * y) * 255) : 128;
        data[i + 2] = 128;
        data[i + 3] = inside ? 255 : 0;
      }
    }
  }
  return data;
}

export function mapUrl(lens: Lens, size = 128): string {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const g = canvas.getContext("2d");
  if (!g) return "";
  const image = g.createImageData(size, size);
  image.data.set(displacementMap(lens, size));
  g.putImageData(image, 0, 0);
  return canvas.toDataURL();
}
