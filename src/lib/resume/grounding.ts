import type { ResumeExtraction } from "./schema";

/**
 * The model is told not to invent anything; this checks that it did not.
 * Facts that cannot be found in the source text are removed or blanked and
 * reported to the user, so a hallucinated employer can never reach a portfolio.
 */

const squash = (v: string) => v.toLowerCase().normalize("NFKD").replace(/[^a-z0-9+#]/g, "");
const words = (v: string) => v.toLowerCase().match(/[a-z0-9+#]{2,}/g) ?? [];

export function groundExtraction(extraction: ResumeExtraction, source: string): ResumeExtraction {
  const haystack = squash(source);
  const vocabulary = new Set(words(source));
  const flags: string[] = [...extraction.uncertain];

  const found = (value: string) => !value.trim() || haystack.includes(squash(value));
  const mostlyFound = (value: string) => {
    const w = words(value);
    return !w.length || w.filter((x) => vocabulary.has(x)).length / w.length >= 0.75;
  };

  const keep = (value: string, label: string) => {
    if (found(value)) return value;
    flags.push(`${label} "${value}" is not in your resume, so it was left blank.`);
    return "";
  };
  const paraphrase = (value: string, label: string) => {
    if (!mostlyFound(value)) flags.push(`Check ${label}: the wording differs from your resume.`);
    return value;
  };
  const filterBy = <T>(items: T[], key: (item: T) => string, label: string) =>
    items.filter((item) => {
      const value = key(item);
      if (value.trim() && found(value)) return true;
      if (value.trim()) flags.push(`Removed ${label} "${value}": it is not in your resume.`);
      return false;
    });

  const names = (list: string[], label: string) => filterBy(list, (x) => x, label);

  const result: ResumeExtraction = {
    ...extraction,
    name: keep(extraction.name, "Name"),
    email: keep(extraction.email, "Email"),
    phone: keep(extraction.phone, "Phone"),
    location: keep(extraction.location, "Location"),
    headline: extraction.headline ? paraphrase(extraction.headline, "the headline") : "",
    summary: extraction.summary ? paraphrase(extraction.summary, "the summary") : "",
    links: filterBy(extraction.links, (l) => l.url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, ""), "link"),
    education: filterBy(extraction.education, (e) => e.institution, "education at").map((e) => ({
      ...e,
      qualification: keep(e.qualification, "Qualification"),
      field: keep(e.field, "Field of study"),
      start: keep(e.start, "Date"),
      end: keep(e.end, "Date"),
    })),
    experience: filterBy(extraction.experience, (e) => e.organization || e.role, "experience at").map((e) => ({
      ...e,
      role: keep(e.role, "Job title"),
      start: keep(e.start, "Date"),
      end: keep(e.end, "Date"),
      highlights: e.highlights.map((h) => paraphrase(h, `a bullet under ${e.organization || e.role}`)),
    })),
    skills: names(extraction.skills, "skill"),
    languages: names(extraction.languages, "language"),
    tools: names(extraction.tools, "tool"),
    projects: filterBy(extraction.projects, (p) => p.title, "project").map((p) => ({
      ...p,
      tech: p.tech.filter(found),
      url: found(p.url.replace(/^https?:\/\/(www\.)?/, "")) ? p.url : "",
      description: p.description ? paraphrase(p.description, `the description of ${p.title}`) : "",
    })),
    certifications: filterBy(extraction.certifications, (c) => c.name, "certification").map((c) => ({
      ...c,
      issuer: keep(c.issuer, "Issuer"),
      date: keep(c.date, "Date"),
    })),
    achievements: extraction.achievements.filter((a) => {
      if (mostlyFound(a)) return true;
      flags.push(`Removed an achievement that is not in your resume: "${a.slice(0, 80)}"`);
      return false;
    }),
    uncertain: [],
  };

  if (!result.name) flags.push("No name was found. Add it before publishing.");
  if (!result.email) flags.push("No email address was found.");
  for (const e of result.experience) {
    if (!e.start && !e.end) flags.push(`Dates are missing for ${e.organization || e.role}.`);
  }
  result.uncertain = [...new Set(flags)].slice(0, 60).map((f) => f.slice(0, 300));
  return result;
}
