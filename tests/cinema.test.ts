import { expect, it } from "vitest";
import { buildPublicSnapshot } from "@/lib/portfolio/publish";
import { samplePortfolio } from "@/lib/portfolio/sample";
import { findStudy } from "@/lib/portfolio/studies";
import { PortfolioDoc } from "@/lib/portfolio/schema";

function fixture() {
  const doc = samplePortfolio("signal");
  doc.theme.videoBackground = "custom";
  doc.theme.videoPlayback = "scroll";
  doc.theme.videoUrl = "https://example.org/hero.mp4";
  const first = doc.projects[0]!;
  first.previewVideo = "https://example.org/demo.webm";
  first.caseStudy = { challenge: "A duplicate payment", approach: "An idempotency key", outcome: "One charge" };
  return PortfolioDoc.parse(doc);
}

it("publishes visible studies while stripping private repository links", () => {
  const doc = fixture();
  doc.projects[0]!.isPrivate = true;
  const study = findStudy(buildPublicSnapshot(doc), "ledger");
  expect(study?.caseStudy?.outcome).toBe("One charge");
  expect(study?.previewVideo).toBe("https://example.org/demo.webm");
  expect(study?.repoUrl).toBe("");
  expect(findStudy(doc, "trace")).toBeUndefined();
  expect(findStudy(doc, "missing")).toBeUndefined();
});

it("removes unpublished project and hero media and denies direct study lookups", () => {
  const doc = fixture();
  doc.projects[0]!.visible = false;
  expect(findStudy(doc, "ledger")).toBeUndefined();
  expect(JSON.stringify(buildPublicSnapshot(doc))).not.toContain("demo.webm");
  doc.projects[0]!.visible = true;
  doc.sections.forEach(s => { if (s.type === "projects" || s.type === "hero") s.visible = false; });
  expect(findStudy(doc, "ledger")).toBeUndefined();
  const snapshot = buildPublicSnapshot(doc);
  expect(snapshot.theme.videoUrl).toBeUndefined();
  expect(snapshot.projects).toHaveLength(0);
  expect(findStudy(snapshot, "ledger")).toBeUndefined();
});

it.each(["http://example.org/clip", "javascript:alert(1)", "https://user:password@example.org/clip", "data:video/mp4,"])("rejects invalid video link %s", (url) => {
  const doc = fixture();
  doc.theme.videoUrl = url;
  expect(PortfolioDoc.safeParse(doc).success).toBe(false);
  doc.theme.videoUrl = "";
  doc.projects[0]!.previewVideo = url;
  expect(PortfolioDoc.safeParse(doc).success).toBe(false);
});
