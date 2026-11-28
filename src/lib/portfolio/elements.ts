import type { PortfolioDoc } from "./schema";

/**
 * Stable element ids. An id names one editable thing on the page and defines the
 * boundary an AI edit may not cross.
 *
 *   page                       background, fonts, whole design
 *   <sectionId>                a section             (hero, about, custom_ab12)
 *   <sectionId>.title          its heading
 *   hero.heading|description|avatar|cta
 *   intro.body, about.body, <customId>.body
 *   project.<id>[.title|.description]
 *   experience.<id>, education.<id>, skills.<id>, certification.<id>, achievement.<id>
 */

export interface ElementInfo {
  id: string;
  type: "page" | "section" | "heading" | "text" | "image" | "button" | "card" | "item";
  label: string;
  /** Present when the element holds editable plain text. */
  text: string | null;
  parentId: string | null;
}

const COLLECTIONS = {
  project: "projects",
  experience: "experience",
  education: "education",
  skills: "skills",
  certification: "certifications",
  achievement: "achievements",
} as const;
type CollectionPrefix = keyof typeof COLLECTIONS;

const COLLECTION_SECTION: Record<CollectionPrefix, string> = {
  project: "projects",
  experience: "experience",
  education: "education",
  skills: "skills",
  certification: "certifications",
  achievement: "achievements",
};

function parse(id: string): string[] {
  return id.split(".");
}

export function describeElement(doc: PortfolioDoc, id: string): ElementInfo | null {
  if (id === "page") return { id, type: "page", label: "Whole page", text: null, parentId: null };
  const [head, second, third, ...extra] = parse(id);
  if (extra.length) return null;

  if (head in COLLECTIONS && second) {
    const prefix = head as CollectionPrefix;
    const list = doc[COLLECTIONS[prefix]] as Array<{ id: string }>;
    const item = list.find((i) => i.id === second);
    if (!item) return null;
    const sectionId = COLLECTION_SECTION[prefix];
    const name = itemName(doc, prefix, second);
    if (!third) {
      const type = prefix === "project" ? "card" : "item";
      const text = prefix === "achievement" ? doc.achievements.find((a) => a.id === second)!.text : null;
      return { id, type, label: `${itemKindLabel(prefix)}: ${name}`, text, parentId: sectionId };
    }
    if (prefix === "project" && (third === "title" || third === "description")) {
      const p = doc.projects.find((x) => x.id === second)!;
      return {
        id,
        type: third === "title" ? "heading" : "text",
        label: `Project ${third}: ${name}`,
        text: p[third],
        parentId: `project.${second}`,
      };
    }
    return null;
  }

  const section = doc.sections.find((s) => s.id === head);
  if (!section || third) return null;
  if (!second) return { id, type: "section", label: `${section.title} section`, text: null, parentId: "page" };

  const base = { id, parentId: head };
  if (second === "title" && section.type !== "hero") {
    return { ...base, type: "heading", label: `${section.title} heading`, text: section.title };
  }
  if (section.type === "hero") {
    if (second === "heading") return { ...base, type: "heading", label: "Hero heading", text: doc.profile.name };
    if (second === "description") return { ...base, type: "text", label: "Hero description", text: doc.profile.headline };
    if (second === "avatar") return { ...base, type: "image", label: "Profile image", text: null };
    if (second === "cta") return { ...base, type: "button", label: "Hero button", text: doc.profile.ctaLabel };
  }
  if (second === "body") {
    if (section.type === "intro") return { ...base, type: "text", label: "Introduction text", text: doc.profile.intro };
    if (section.type === "about") return { ...base, type: "text", label: "About text", text: doc.profile.about };
    if (section.type === "custom") return { ...base, type: "text", label: `${section.title} text`, text: section.body };
  }
  return null;
}

function itemKindLabel(prefix: CollectionPrefix): string {
  return {
    project: "Project card",
    experience: "Experience entry",
    education: "Education entry",
    skills: "Skill group",
    certification: "Certification",
    achievement: "Achievement",
  }[prefix];
}

function itemName(doc: PortfolioDoc, prefix: CollectionPrefix, itemId: string): string {
  const clip = (s: string) => (s.length > 40 ? `${s.slice(0, 40)}…` : s || "Untitled");
  switch (prefix) {
    case "project":
      return clip(doc.projects.find((p) => p.id === itemId)!.title);
    case "experience":
      return clip(doc.experience.find((e) => e.id === itemId)!.role);
    case "education":
      return clip(doc.education.find((e) => e.id === itemId)!.institution);
    case "skills":
      return clip(doc.skills.find((e) => e.id === itemId)!.name);
    case "certification":
      return clip(doc.certifications.find((e) => e.id === itemId)!.name);
    case "achievement":
      return clip(doc.achievements.find((e) => e.id === itemId)!.text);
  }
}

/** True when `target` is the selected element or sits inside it. */
export function isWithin(doc: PortfolioDoc, target: string, selected: string): boolean {
  let current: string | null = target;
  for (let depth = 0; current && depth < 6; depth++) {
    if (current === selected) return true;
    current = describeElement(doc, current)?.parentId ?? null;
  }
  return false;
}

/** Returns a new document with the element's text replaced, or null if it has no text. */
export function setElementText(doc: PortfolioDoc, id: string, value: string): PortfolioDoc | null {
  const info = describeElement(doc, id);
  if (!info || info.text === null) return null;
  const [head, second, third] = parse(id);

  if (head === "project") {
    return {
      ...doc,
      projects: doc.projects.map((p) => (p.id === second ? { ...p, [third as "title" | "description"]: value } : p)),
    };
  }
  if (head === "achievement") {
    return { ...doc, achievements: doc.achievements.map((a) => (a.id === second ? { ...a, text: value } : a)) };
  }
  const section = doc.sections.find((s) => s.id === head)!;
  if (second === "title") {
    return { ...doc, sections: doc.sections.map((s) => (s.id === head ? { ...s, title: value } : s)) };
  }
  if (section.type === "custom") {
    return { ...doc, sections: doc.sections.map((s) => (s.id === head ? { ...s, body: value } : s)) };
  }
  const key = ({ heading: "name", description: "headline", cta: "ctaLabel" } as const)[second as "heading"];
  const profileKey = key ?? (section.type === "intro" ? "intro" : "about");
  return { ...doc, profile: { ...doc.profile, [profileKey]: value } };
}

/** Every selectable element, in page order. Powers the keyboard-accessible element list. */
export function listElements(doc: PortfolioDoc): ElementInfo[] {
  const ids: string[] = ["page"];
  for (const s of doc.sections) {
    ids.push(s.id);
    if (s.type === "hero") ids.push("hero.heading", "hero.description", "hero.avatar", "hero.cta");
    else ids.push(`${s.id}.title`);
    if (s.type === "intro" || s.type === "about" || s.type === "custom") ids.push(`${s.id}.body`);
    if (s.type === "projects") {
      for (const p of doc.projects) ids.push(`project.${p.id}`, `project.${p.id}.title`, `project.${p.id}.description`);
    }
    if (s.type === "experience") ids.push(...doc.experience.map((e) => `experience.${e.id}`));
    if (s.type === "education") ids.push(...doc.education.map((e) => `education.${e.id}`));
    if (s.type === "skills") ids.push(...doc.skills.map((e) => `skills.${e.id}`));
    if (s.type === "certifications") ids.push(...doc.certifications.map((e) => `certification.${e.id}`));
    if (s.type === "achievements") ids.push(...doc.achievements.map((e) => `achievement.${e.id}`));
  }
  return ids.map((id) => describeElement(doc, id)).filter((e): e is ElementInfo => e !== null);
}
