import type { PortfolioDoc, Project } from "./schema";

export const hasStudy = (p: Project) => p.visible && Boolean(p.caseStudy && Object.values(p.caseStudy).some(text => text.trim()));

export function findStudy(doc: PortfolioDoc, id: string) {
  if (!doc.sections.some(s => s.type === "projects" && s.visible)) return undefined;
  return doc.projects.find(p => p.id === id && hasStudy(p));
}
