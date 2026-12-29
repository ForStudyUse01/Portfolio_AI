export const RING_COUNT = 72;
const { sin, cos, hypot } = Math;

// A circular tube along a three-lobed space curve. The two axes of each
// cross-section are radial and perpendicular to the local tangent.
export function ringPose(index: number, phase: number) {
  const t = index * 2 * Math.PI / RING_COUNT;
  const radius = 145;
  const z = 59 * sin(3 * t);
  const slope = 177 * cos(3 * t);
  const length = hypot(radius, slope);
  const yaw = t + phase;
  const tilt = 0.83 + 0.18 * sin(phase * 2);
  const x = cos(yaw), y = sin(yaw);
  const c = cos(tilt), s = sin(tilt);
  const tube = 49 + 13 * cos(3 * t);
  const depth = radius * y * s + z * c;
  const axes = [
    tube * x, tube * y * c,
    tube * y * slope / length, -tube * (x * slope * c + radius * s) / length,
    radius * x, radius * y * c - z * s,
  ];
  return {
    transform: "matrix(" + axes.map((v) => v.toFixed(3)).join(" ") + ")",
    opacity: Number((0.67 + depth / 480).toFixed(3)),
  };
}
