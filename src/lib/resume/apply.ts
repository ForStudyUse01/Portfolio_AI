import { newId } from "@/lib/portfolio/defaults";
import { isSafeUrl, PortfolioDoc, type SocialLink } from "@/lib/portfolio/schema";
import type { ResumeExtraction } from "./schema";

function linkKind(url: string): SocialLink["kind"] {
  if (/github\.com/i.test(url)) return "github";
  if (/linkedin\.com/i.test(url)) return "linkedin";
  if (/(twitter|x)\.com/i.test(url)) return "twitter";
  return "website";
}

const safe = (url: string) => {
  if (!url) return "";
  const withScheme = /^[a-z]+:/i.test(url) ? url : `https://${url}`;
  return isSafeUrl(withScheme) ? withScheme : "";
};

/** False for an entry the user added and left empty. */
const filled = (item: object) => Object.entries(item).some(([key, value]) => key !== "kind" && value.length > 0);

/**
 * Merges a reviewed extraction into the draft. Resume sections are replaced so a
 * newer resume supersedes an older one; GitHub and manual projects are kept.
 */
export function applyExtraction(doc: PortfolioDoc, reviewed: ResumeExtraction): PortfolioDoc {
  const x = {
    ...reviewed,
    education: reviewed.education.filter(filled),
    experience: reviewed.experience.filter(filled),
    projects: reviewed.projects.filter(filled),
    certifications: reviewed.certifications.filter(filled),
  };
  const groups = [
    { name: "Languages", items: x.languages },
    { name: "Frameworks and tools", items: x.tools },
    { name: "Skills", items: x.skills },
  ].filter((g) => g.items.length);

  const links = x.links
    .map((l) => ({ id: newId("link"), kind: linkKind(l.url), label: l.label, url: safe(l.url) }))
    .filter((l) => l.url);
  const existing = doc.profile.links.filter((l) => !links.some((n) => n.kind === l.kind && n.kind !== "website"));

  const keptProjects = doc.projects.filter((p) => p.source !== "resume");
  const titles = new Set(keptProjects.map((p) => p.title.toLowerCase()));

  return PortfolioDoc.parse({
    ...doc,
    profile: {
      ...doc.profile,
      name: x.name || doc.profile.name,
      headline: x.headline || doc.profile.headline,
      about: x.summary || doc.profile.about,
      email: x.email || doc.profile.email,
      phone: x.phone || doc.profile.phone,
      location: x.location || doc.profile.location,
      links: [...existing, ...links].slice(0, 12),
    },
    skills: groups.length ? groups.map((g) => ({ id: newId("skill"), name: g.name, items: g.items.slice(0, 60) })) : doc.skills,
    experience: x.experience.length ? x.experience.map((e) => ({ id: newId("exp"), ...e })) : doc.experience,
    education: x.education.length ? x.education.map((e) => ({ id: newId("edu"), ...e })).slice(0, 15) : doc.education,
    certifications: x.certifications.length
      ? x.certifications.map((c) => ({ id: newId("cert"), url: "", ...c }))
      : doc.certifications,
    achievements: x.achievements.length ? x.achievements.map((text) => ({ id: newId("ach"), text })) : doc.achievements,
    projects: [
      ...keptProjects,
      ...x.projects
        .filter((p) => !titles.has(p.title.toLowerCase()))
        .map((p) => ({
          id: newId("proj"),
          title: p.title,
          description: p.description,
          tech: p.tech,
          url: safe(p.url),
          repoUrl: "",
          imageUrl: "",
          source: "resume" as const,
          githubRepoId: null,
          isPrivate: false,
          visible: true,
        })),
    ].slice(0, 40),
  });
}
