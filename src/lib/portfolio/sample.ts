import { emptyPortfolio } from "./defaults";
import type { PortfolioDoc, TemplateId } from "./schema";

/**
 * A fictional person, used only to demonstrate templates on public marketing
 * pages (always labelled "sample") and in tests. Never written to the database.
 */
export function samplePortfolio(templateId: TemplateId = "minimal"): PortfolioDoc {
  const doc = emptyPortfolio("Mira Okafor", templateId);
  if (templateId === "signal" || templateId === "pressbook") {
    doc.theme.depth3d = true;
    doc.theme.horizontalProjects = true;
    doc.theme.cinematicScroll = true;
    doc.theme.pointerEffects = true;
    doc.theme.pageTransitions = true;
    doc.theme.preloader = true;
    doc.theme.splitText = true;
    doc.theme.interactiveBackground = true;
    doc.theme.particles = true;
    doc.theme.liquidImages = true;
    doc.theme.cursorTrail = true;
  }
  if (templateId === "signal") doc.theme.lighting = "moonlight";
  if (templateId === "pressbook") doc.theme.lighting = "amber";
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

/**
 * The same fictional person with a longer record, for the full-page template
 * demos, where there has to be enough to scroll through.
 */
export function sampleShowcase(templateId: TemplateId = "minimal"): PortfolioDoc {
  const doc = samplePortfolio(templateId);
  const extra = { url: "", imageUrl: "", source: "manual" as const, githubRepoId: null, isPrivate: false, visible: true };
  return {
    ...doc,
    skills: [...doc.skills, { id: "practice", name: "Practice", items: ["API design", "Incident review", "Observability"] }],
    projects: [
      ...doc.projects,
      { ...extra, id: "quiet", title: "Quietpager", description: "Groups repeated alerts so the person on call is woken once, with the context attached.", tech: ["Go", "Kafka"], repoUrl: "https://github.com/example/quietpager" },
      { ...extra, id: "drift", title: "Driftcheck", description: "Compares running infrastructure with its Terraform and reports what no longer matches.", tech: ["Python", "Terraform"], repoUrl: "https://github.com/example/driftcheck" },
    ],
    experience: [
      ...doc.experience,
      { id: "x3", kind: "work", role: "Volunteer mentor", organization: "Open Source Fridays", location: "Lagos", start: "2020", end: "2021", highlights: ["Reviewed first contributions.", "Ran a weekly session on reading unfamiliar code."] },
    ],
    certifications: [{ id: "c1", name: "Sample cloud practitioner certificate", issuer: "Example Institute", date: "2024", url: "" }],
    achievements: [
      { id: "a1", text: "Gave a talk on idempotent payment APIs at a sample developer meetup." },
      { id: "a2", text: "Maintains a small open source library for retry policies." },
    ],
  };
}
