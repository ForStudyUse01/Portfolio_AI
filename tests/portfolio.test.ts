import { describe, expect, it } from "vitest";
import { applyOperations, ChangeRequest, checkChange } from "@/lib/portfolio/changes";
import { describeElement, isWithin, listElements, setElementText } from "@/lib/portfolio/elements";
import { canRedo, canUndo, createHistory, current, push, redo, restore, undo } from "@/lib/portfolio/history";
import { buildPublicSnapshot, slugProblem, suggestSlug } from "@/lib/portfolio/publish";
import { PortfolioDoc } from "@/lib/portfolio/schema";
import { samplePortfolio } from "@/lib/portfolio/sample";

const doc = samplePortfolio();
const check = (operations: unknown[], selected: string | null) =>
  checkChange(doc, ChangeRequest.parse({ summary: "test", operations }), selected);

describe("AI change contract", () => {
  it("rejects anything that is not a typed operation", () => {
    for (const operations of [
      [{ op: "run_script", code: "alert(1)" }],
      [{ op: "set_style", target: "hero", style: { css: "x" } }],
      [{ op: "set_style", target: "hero", style: { textColor: "url(javascript:1)" } }],
      [{ op: "set_text", target: "hero.heading", value: "a", html: "<b>" }],
    ]) {
      expect(ChangeRequest.safeParse({ summary: "x", operations }).success).toBe(false);
    }
  });

  it("keeps edits inside the selected element", () => {
    const result = check(
      [
        { op: "set_style", target: "project.ledger.title", style: { weight: 700 } },
        { op: "set_style", target: "project.trace", style: { weight: 700 } },
        { op: "set_theme", theme: { background: "#000000" } },
        { op: "set_template", templateId: "swiss" },
        { op: "set_section_visibility", sectionId: "about", visible: false },
      ],
      "project.ledger",
    );
    expect(result.allowed).toHaveLength(1);
    expect(result.rejected).toHaveLength(4);
  });

  it("flags whole-site changes as broad and rejects unknown elements", () => {
    expect(check([{ op: "set_theme", theme: { density: "airy" } }], null).broad).toBe(true);
    expect(check([{ op: "set_text", target: "project.nope.title", value: "x" }], null).rejected).toHaveLength(1);
  });

  it("warns when a rewrite introduces a figure that is not in the portfolio", () => {
    const result = check([{ op: "set_text", target: "intro.body", value: "I cut latency by 87%." }], "intro");
    expect(result.warnings[0]).toContain("87%");
    expect(check([{ op: "set_text", target: "intro.body", value: "Quiet systems." }], "intro").warnings).toHaveLength(0);
  });

  it("never lets a change leave the document invalid", () => {
    const next = applyOperations(doc, [{ op: "set_text", target: "hero.heading", value: "x".repeat(4000) }]);
    expect(next).toBe(doc);
  });

  it("reorders without ever dropping items", () => {
    const next = applyOperations(doc, [{ op: "reorder_projects", order: ["trace", "ghost"] }]);
    expect(next.projects.map((p) => p.id)).toEqual(["trace", "ledger"]);
  });
});

describe("element ids", () => {
  it("describes every listed element and knows nesting", () => {
    for (const element of listElements(doc)) expect(describeElement(doc, element.id)).toEqual(element);
    expect(isWithin(doc, "project.ledger.title", "projects")).toBe(true);
    expect(isWithin(doc, "project.ledger.title", "about")).toBe(false);
  });

  it("writes text to the right place without mutating the original", () => {
    expect(setElementText(doc, "hero.heading", "New")!.profile.name).toBe("New");
    expect(setElementText(doc, "about.title", "Me")!.sections.find((s) => s.id === "about")!.title).toBe("Me");
    expect(setElementText(doc, "page", "x")).toBeNull();
    expect(doc.profile.name).toBe("Mira Okafor");
  });
});

describe("history", () => {
  it("undoes, redoes, merges typing and restores", () => {
    const named = (name: string) => ({ ...doc, profile: { ...doc.profile, name } });
    let h = createHistory(doc);
    h = push(h, named("A"), "type", { mergeKey: "name", now: 1000 });
    h = push(h, named("AB"), "type", { mergeKey: "name", now: 1500 });
    expect(h.steps).toHaveLength(2);
    h = push(h, named("ABC"), "later", { now: 9000 });
    h = undo(h);
    expect(current(h).profile.name).toBe("AB");
    expect(canRedo(h)).toBe(true);
    expect(current(redo(h)).profile.name).toBe("ABC");
    h = restore(h, 0);
    expect(current(h).profile.name).toBe("Mira Okafor");
    expect(canUndo(h)).toBe(true);
  });
});

describe("publishing", () => {
  const secretive: PortfolioDoc = {
    ...doc,
    profile: { ...doc.profile, phone: "+1 555 0100 999", showPhone: false, email: "hidden@example.com", showEmail: false },
    sections: doc.sections.map((s) => (s.id === "experience" ? { ...s, visible: false } : s)),
    projects: [
      { ...doc.projects[0], isPrivate: true, repoUrl: "https://github.com/me/private-repo", githubRepoId: 42 },
      { ...doc.projects[1], title: "Hidden project", visible: false },
    ],
  };

  it("removes private and hidden data from the snapshot itself", () => {
    const snapshot = buildPublicSnapshot(secretive);
    const json = JSON.stringify(snapshot);
    for (const leak of ["555 0100", "hidden@example.com", "private-repo", "Hidden project", "Northwind Pay"]) {
      expect(json).not.toContain(leak);
    }
    expect(snapshot.projects[0].githubRepoId).toBeNull();
    expect(PortfolioDoc.safeParse(snapshot).success).toBe(true);
  });

  it("validates and suggests addresses", () => {
    for (const bad of ["ab", "-abc", "abc-", "a--b", "Dashboard", "dashboard", "a b"]) expect(slugProblem(bad)).toBeTruthy();
    expect(slugProblem("mira-okafor")).toBeNull();
    expect(suggestSlug("Zoë  O'Brien")).toBe("zoe-o-brien");
    expect(suggestSlug("李")).toBe("");
  });

  it("blocks script links in the document schema", () => {
    const bad = { ...doc, projects: [{ ...doc.projects[0], url: "javascript:alert(1)" }] };
    expect(PortfolioDoc.safeParse(bad).success).toBe(false);
  });
});
