/** Upload validation shared by the browser (early feedback) and the server (enforcement). */

export const MAX_RESUME_BYTES = 5 * 1024 * 1024;
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

export const RESUME_TYPES = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
} as const;

const startsWith = (bytes: Uint8Array, signature: number[], offset = 0) =>
  signature.every((byte, i) => bytes[offset + i] === byte);

export function sniffResume(bytes: Uint8Array, fileName: string): keyof typeof RESUME_TYPES | null {
  const ext = fileName.toLowerCase().split(".").pop();
  if (ext === "pdf" && startsWith(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d])) return "pdf";
  // DOCX is a zip archive; the text extractor additionally requires word/document.xml.
  if (ext === "docx" && startsWith(bytes, [0x50, 0x4b, 0x03, 0x04])) return "docx";
  return null;
}

export function sniffImage(bytes: Uint8Array): { ext: string; mime: string } | null {
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return { ext: "png", mime: "image/png" };
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return { ext: "jpg", mime: "image/jpeg" };
  if (startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) && startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8)) {
    return { ext: "webp", mime: "image/webp" };
  }
  return null;
}
