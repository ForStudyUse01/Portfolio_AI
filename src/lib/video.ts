export const VIDEO_BYTES = 25 * 1024 * 1024;
export const VIDEO_BUCKET = "portfolio-videos";
export function videoType(bytes: Uint8Array) {
  if (bytes.length < 12) return null;
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) return "video/webm";
  if (String.fromCharCode(...bytes.slice(4, 8)) === "ftyp") return "video/mp4";
  return null;
}
