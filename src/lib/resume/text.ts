import { strFromU8, unzipSync } from "fflate";
import { extractText, getDocumentProxy } from "unpdf";

export class UnreadableResume extends Error {}

const MAX_TEXT = 40_000;
const MAX_XML_BYTES = 8 * 1024 * 1024;
const MAX_PAGES = 15;

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

export function docxXmlToText(xml: string): string {
  return xml
    .replace(/<w:tab\b[^>]*\/>/g, "\t")
    .replace(/<w:br\b[^>]*\/>/g, "\n")
    .replace(/<\/w:p>/g, "\n")
    .replace(/<w:instrText[\s\S]*?<\/w:instrText>/g, "")
    .replace(/<[^>]+>/g, "")
    .replace(/&(#x?[0-9a-f]+|\w+);/gi, (match, code: string) => {
      if (code[0] !== "#") return ENTITIES[code] ?? match;
      const n = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return n <= 0x10ffff ? String.fromCodePoint(n) : "";
    });
}

function docxText(bytes: Uint8Array): string {
  let tooBig = false;
  const files = unzipSync(bytes, {
    // Only the body is inflated, and only if it is a sane size (zip bomb guard).
    filter: (file) => {
      if (file.name !== "word/document.xml") return false;
      tooBig = file.originalSize > MAX_XML_BYTES;
      return !tooBig;
    },
  });
  const body = files["word/document.xml"];
  if (!body) throw new UnreadableResume(tooBig ? "That document is too large to read." : "That file is not a Word document.");
  return docxXmlToText(strFromU8(body));
}

async function pdfText(bytes: Uint8Array): Promise<string> {
  const pdf = await getDocumentProxy(bytes);
  if (pdf.numPages > MAX_PAGES) throw new UnreadableResume(`Resumes can be at most ${MAX_PAGES} pages.`);
  const { text } = await extractText(pdf, { mergePages: false });
  return text.join("\n");
}

export async function extractResumeText(bytes: Uint8Array, kind: "pdf" | "docx"): Promise<string> {
  let text: string;
  try {
    // pdf.js may transfer the buffer it is given, so hand it a copy.
    text = kind === "pdf" ? await pdfText(bytes.slice()) : docxText(bytes);
  } catch (error) {
    if (error instanceof UnreadableResume) throw error;
    throw new UnreadableResume("We could not read that file. It may be damaged or password protected.");
  }
  text = text.replace(/\u0000/g, "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  if (text.length < 40) {
    throw new UnreadableResume("No text found. Scanned image resumes are not supported; export a text-based PDF or DOCX.");
  }
  return text.slice(0, MAX_TEXT);
}
