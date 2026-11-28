import { emptyPortfolio } from "./defaults";
import type { PortfolioDoc, TemplateId } from "./schema";

/**
 * A fictional person, used only to demonstrate templates on public marketing
 * pages (always labelled "sample") and in tests. Never written to the database.
 */
export function samplePortfolio(templateId: TemplateId = "minimal"): PortfolioDoc {
  const doc = emptyPortfolio("Mira Okafor", templateId);
  return {
    ...doc,
    profile: {
      ...doc.profile,
      headline: "Backend developer who likes quiet, reliable systems",
      intro: "I build the parts of products that people only notice when they break.",
      about: "Five years across payments and developer tooling.\n\nI care about readable code, honest error messages and on-call rotations that let people sleep.",
      location: "Lagos, Nigeria",
      email: "mira@example.com",
      showEmail: true,
      links: [
        { id: "gh", kind: "github", label: "GitHub", url: "https://github.com/example" },
        { id: "li", kind: "linkedin", label: "LinkedIn", url: "https://www.linkedin.com/in/example" },
      ],
    },
    skills: [
      { id: "lang", name: "Languages", items: ["Go", "TypeScript", "Python", "SQL"] },
      { id: "tools", name: "Tools", items: ["PostgreSQL", "Kafka", "Docker", "Terraform"] },
    ],
    projects: [
      { id: "ledger", title: "Ledgerline", description: "A double-entry ledger service with idempotent writes and a replayable audit log.", tech: ["Go", "PostgreSQL"], url: "https://example.com", repoUrl: "https://github.com/example/ledgerline", imageUrl: "", source: "manual", githubRepoId: null, isPrivate: false, visible: true },
      { id: "trace", title: "Tracepaper", description: "Turns distributed traces into a readable incident timeline.", tech: ["TypeScript", "OpenTelemetry"], url: "", repoUrl: "https://github.com/example/tracepaper", imageUrl: "", source: "manual", githubRepoId: null, isPrivate: false, visible: true },
    ],
    experience: [
      { id: "x1", kind: "work", role: "Backend engineer", organization: "Northwind Pay", location: "Remote", start: "2023", end: "Present", highlights: ["Owns the settlement pipeline.", "Introduced contract tests between four services."] },
      { id: "x2", kind: "internship", role: "Software intern", organization: "Harbor Labs", location: "Lagos", start: "2021", end: "2022", highlights: ["Built internal release tooling."] },
    ],
    education: [{ id: "e1", institution: "University of Lagos", qualification: "BSc", field: "Computer Science", start: "2018", end: "2022", details: "" }],
  };
}
