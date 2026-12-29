import type { TemplateId } from "./schema";

/** Server components need template names without importing the client-side renderers. */
export const TEMPLATE_NAMES: Record<TemplateId, string> = {
  swiss: "Premium Editorial",
  obsidian: "Interactive 3D",
  minimal: "Modern Minimal",
  creative: "Creative Showcase",
  brutalist: "Dark Technical",
  dossier: "Sidebar Résumé",
  timeline: "Career Timeline",
  bento: "Bento Board",
  register: "Project Index",
  gallery: "Image Gallery",
  poster: "Cobalt Poster",
  letter: "Open Letter",
  chapters: "Full-Screen Chapters",
  journal: "Research Paper",
  signal: "Night Signal",
  pressbook: "Pressbook",
  "field-journal": "Field Journal",
  "title-sequence": "Title Sequence",
  daylight: "Daylight Studio",
  blueprint: "Spec Sheet",
};
