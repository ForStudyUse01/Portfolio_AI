import type { TemplateId } from "./schema";

/** Server components need template names without importing the client-side renderers. */
export const TEMPLATE_NAMES: Record<TemplateId, string> = {
  swiss: "Premium Editorial",
  obsidian: "Interactive 3D",
  minimal: "Modern Minimal",
  creative: "Creative Showcase",
  brutalist: "Dark Technical",
};
