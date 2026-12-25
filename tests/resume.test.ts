import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { sniffImage, sniffResume } from "@/lib/files";
import { samplePortfolio } from "@/lib/portfolio/sample";
import { applyExtraction } from "@/lib/resume/apply";
import { groundExtraction } from "@/lib/resume/grounding";
import { heuristicExtract } from "@/lib/resume/heuristic";
import { ResumeExtraction } from "@/lib/resume/schema";
import { extractResumeText, UnreadableResume } from "@/lib/resume/text";

const RESUME = `Ada Nwosu
Platform engineer
ada@example.com
github.com/ada-n

Experience
Platform Engineer | Brightline | Jan 2022 - Present
- Moved deployments to a single pipeline.

Education
University of Ibadan
BSc Computer Science 2017 - 2021

Skills
Go, Terraform, PostgreSQL

Projects
Queuekeeper
- A small job queue with retries.`;

const docx = (text: string) =>
  zipSync({
    "word/document.xml": strToU8(
      `<w:document><w:body>${text.split("\n").map((l) => `<w:p><w:r><w:t>${l}</w:t></w:r></w:p>`).join("")}</w:body></w:document>`,
    ),
  });

describe("upload validation", () => {
  it("trusts file contents, not the extension", () => {
    expect(sniffResume(strToU8("%PDF-1.7"), "cv.pdf")).toBe("pdf");
    expect(sniffResume(docx("x"), "cv.docx")).toBe("docx");
    expect(sniffResume(strToU8("MZ executable"), "cv.pdf")).toBeNull();
    expect(sniffResume(strToU8("%PDF-1.7"), "cv.exe")).toBeNull();
    expect(sniffImage(strToU8("<svg onload=alert(1)>"))).toBeNull();
  });
});

describe("text extraction", () => {
  it("reads a docx and decodes entities", async () => {
    const text = await extractResumeText(docx(`${RESUME}\nR&amp;D`), "docx");
    expect(text).toContain("Brightline");
    expect(text).toContain("R&D");
  });

  it("explains unreadable files", async () => {
    await expect(extractResumeText(strToU8("%PDF-garbage"), "pdf")).rejects.toThrow(UnreadableResume);
    await expect(extractResumeText(zipSync({ "other.txt": strToU8("x") }), "docx")).rejects.toThrow("not a Word document");
  });
});

describe("extraction and grounding", () => {
  it("copies facts from recognised headings", () => {
    const x = heuristicExtract(RESUME);
    expect(x.name).toBe("Ada Nwosu");
    expect(x.email).toBe("ada@example.com");
    expect(x.experience[0]).toMatchObject({ role: "Platform Engineer", organization: "Brightline", end: "Present" });
    expect(x.skills).toContain("Terraform");
    expect(x.projects[0].title).toBe("Queuekeeper");
  });

  it("splits one-line projects into a name and a description", () => {
    const x = heuristicExtract("Riya\nProjects\nTrail Mapper - Offline hiking maps.\nLedger Lite: Expense tracker.");
    expect(x.projects).toEqual([
      expect.objectContaining({ title: "Trail Mapper", description: "Offline hiking maps." }),
      expect.objectContaining({ title: "Ledger Lite", description: "Expense tracker." }),
    ]);
  });

  it("removes invented employers, skills and projects, and says so", () => {
    const hallucinated = ResumeExtraction.parse({
      name: "Ada Nwosu",
      email: "ada@example.com",
      experience: [{ organization: "Brightline", role: "Chief Architect" }, { organization: "Google", role: "Engineer" }],
      skills: ["Go", "Kubernetes"],
      projects: [{ title: "Queuekeeper" }, { title: "Moonbase" }],
      achievements: ["Won the national hackathon championship"],
    });
    const grounded = groundExtraction(hallucinated, RESUME);
    expect(grounded.experience.map((e) => e.organization)).toEqual(["Brightline"]);
    expect(grounded.experience[0].role).toBe("");
    expect(grounded.skills).toEqual(["Go"]);
    expect(grounded.projects.map((p) => p.title)).toEqual(["Queuekeeper"]);
    expect(grounded.achievements).toEqual([]);
    expect(grounded.uncertain.join(" ")).toMatch(/Google/);
  });

  it("applies a reviewed extraction, keeping manual projects and dropping unsafe links", () => {
    const x = ResumeExtraction.parse({
      name: "Ada Nwosu",
      links: [{ label: "bad", url: "javascript:alert(1)" }, { label: "GitHub", url: "github.com/ada-n" }],
      projects: [{ title: "Queuekeeper" }],
    });
    const next = applyExtraction(samplePortfolio(), x);
    expect(next.profile.name).toBe("Ada Nwosu");
    expect(next.profile.links.map((l) => l.url)).not.toContain("javascript:alert(1)");
    expect(next.profile.links.map((l) => l.url)).toContain("https://github.com/ada-n");
    expect(next.projects.map((p) => p.title)).toEqual(["Ledgerline", "Tracepaper", "Queuekeeper"]);
    expect(next.experience).toHaveLength(2);
  });
});

describe("entries added by hand during review", () => {
  it("keeps filled entries and drops blank ones", () => {
    const x = ResumeExtraction.parse({
      experience: [{}, { role: "Intern" }],
      projects: [{}],
      education: [{}],
      certifications: [{}],
    });
    const before = samplePortfolio();
    const next = applyExtraction(before, x);
    expect(next.experience.map((e) => e.role)).toEqual(["Intern"]);
    expect(next.education).toEqual(before.education);
    expect(next.certifications).toEqual(before.certifications);
    expect(next.projects.some((p) => !p.title)).toBe(false);
  });
});
