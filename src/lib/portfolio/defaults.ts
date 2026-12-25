import type { PortfolioDoc, Section, SectionType, TemplateId } from "./schema";

export function newId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;
}

export const SECTION_TITLES: Record<SectionType, string> = {
  hero: "Hero",
  intro: "Introduction",
  about: "About me",
  skills: "Skills",
  projects: "Projects",
  experience: "Experience",
  education: "Education",
  certifications: "Certifications",
  achievements: "Achievements",
  contact: "Contact",
  custom: "New section",
};

const DEFAULT_ORDER: SectionType[] = [
  "hero",
  "intro",
  "about",
  "skills",
  "projects",
  "experience",
  "education",
  "certifications",
  "achievements",
  "contact",
];

export function defaultSections(): Section[] {
  return DEFAULT_ORDER.map((type) => ({ id: type, type, title: SECTION_TITLES[type], visible: true, body: "" }));
}

export function emptyPortfolio(name = "", templateId: TemplateId = "minimal"): PortfolioDoc {
  return {
    schemaVersion: 1,
    templateId,
    theme: {
      accent: null,
      background: null,
      fontPair: "template",
      density: "normal",
      motion: "subtle",
      scene3d: true,
      backdrop: "plain",
    },
    profile: {
      name,
      headline: "",
      intro: "",
      about: "",
      location: "",
      email: "",
      phone: "",
      showEmail: false,
      showPhone: false,
      avatarUrl: "",
      ctaLabel: "See my work",
      links: [],
    },
    sections: defaultSections(),
    projects: [],
    experience: [],
    education: [],
    skills: [],
    certifications: [],
    achievements: [],
    styles: {},
  };
}

export interface CompletionItem {
  label: string;
  done: boolean;
  href: string;
}

/** Drives the dashboard "completion" panel. */
export function completionChecklist(doc: PortfolioDoc): CompletionItem[] {
  return [
    { label: "Add your name", done: !!doc.profile.name.trim(), href: "/dashboard/editor?tab=content" },
    { label: "Write a headline", done: !!doc.profile.headline.trim(), href: "/dashboard/editor?tab=content" },
    { label: "Describe yourself", done: !!(doc.profile.about.trim() || doc.profile.intro.trim()), href: "/dashboard/editor?tab=content" },
    { label: "List your skills", done: doc.skills.some((g) => g.items.length > 0), href: "/dashboard/resume" },
    { label: "Show at least one project", done: doc.projects.some((p) => p.visible), href: "/dashboard/github" },
    {
      label: "Add experience or education",
      done: doc.experience.length > 0 || doc.education.length > 0,
      href: "/dashboard/resume",
    },
    {
      label: "Give recruiters a way to reach you",
      done: doc.profile.links.length > 0 || (doc.profile.showEmail && !!doc.profile.email),
      href: "/dashboard/editor?tab=content",
    },
  ];
}
