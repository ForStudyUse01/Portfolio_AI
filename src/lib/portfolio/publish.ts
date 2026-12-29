import type { PortfolioDoc } from "./schema";

/**
 * Builds what recruiters receive. Allow-list thinking: hidden content, private
 * contact details and private repository links are removed from the data itself,
 * not merely hidden with CSS.
 */
export function buildPublicSnapshot(doc: PortfolioDoc): PortfolioDoc {
  const visible = new Set(doc.sections.filter((s) => s.visible).map((s) => s.type));
  const sections = doc.sections.filter((s) => s.visible);
  const projects = visible.has("projects")
    ? doc.projects
        .filter((p) => p.visible)
        .map((p) => ({ ...p, repoUrl: p.isPrivate ? "" : p.repoUrl, githubRepoId: null }))
    : [];

  const kept = new Set<string>(["page", ...sections.map((s) => s.id), ...projects.map((p) => p.id)]);
  const hiddenSections = new Set(doc.sections.filter((s) => !s.visible).map((s) => s.id));
  const styles = Object.fromEntries(
    Object.entries(doc.styles).filter(([key]) => {
      const [head, second] = key.split(".");
      if (head === "project") return kept.has(second);
      return !hiddenSections.has(head);
    }),
  );

  return {
    ...doc,
    theme: visible.has("hero") && doc.theme.videoBackground === "custom"
      ? doc.theme : { ...doc.theme, videoUrl: undefined, videoPoster: undefined, videoTrim: undefined },
    sections,
    projects,
    experience: visible.has("experience") ? doc.experience : [],
    education: visible.has("education") ? doc.education : [],
    skills: visible.has("skills") ? doc.skills : [],
    certifications: visible.has("certifications") ? doc.certifications : [],
    achievements: visible.has("achievements") ? doc.achievements : [],
    profile: {
      ...doc.profile,
      intro: visible.has("intro") ? doc.profile.intro : "",
      about: visible.has("about") ? doc.profile.about : "",
      email: doc.profile.showEmail ? doc.profile.email : "",
      phone: doc.profile.showPhone ? doc.profile.phone : "",
      links: doc.profile.links.filter((l) => l.url),
    },
    styles,
  };
}

const RESERVED = new Set([
  "admin", "api", "auth", "dashboard", "login", "logout", "signup", "settings", "support", "help",
  "about", "templates", "yourstory", "root", "u", "www", "dev", "preview", "null", "undefined",
]);

/** A starting suggestion from the person's name, or "" if none is usable. */
export function suggestSlug(name: string): string {
  const slug = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 30)
    .replace(/-+$/, "");
  return slugProblem(slug) ? "" : slug;
}

/** Shared rule for usernames and custom slugs. Mirrors the database check constraint. */
export function slugProblem(value: string): string | null {
  if (!/^[a-z0-9](?:[a-z0-9-]{1,28}[a-z0-9])$/.test(value)) {
    return "Use 3 to 30 lowercase letters, numbers or hyphens, starting and ending with a letter or number.";
  }
  if (value.includes("--")) return "Avoid two hyphens in a row.";
  if (RESERVED.has(value)) return "That address is reserved.";
  return null;
}
