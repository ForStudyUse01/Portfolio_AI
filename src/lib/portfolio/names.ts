import type { TemplateId } from "./schema";

/** Server components need template names without importing the client-side renderers. */
export const TEMPLATE_NAMES: Record<TemplateId, string> = {
  obsidian: "Obsidian 3D",
  swiss: "Swiss Editorial",
  brutalist: "Neo Brutalist",
  creative: "Creative Developer",
  minimal: "Minimal Professional",
};
