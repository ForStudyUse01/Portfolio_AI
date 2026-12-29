import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { PortfolioView } from "@/components/portfolio/PortfolioView";
import { samplePortfolio } from "@/lib/portfolio/sample";
import { Project, TEMPLATE_IDS } from "@/lib/portfolio/schema";

it.each(TEMPLATE_IDS)("%s exposes the gallery without external links", (id) => {
  const doc = samplePortfolio(id);
  const imageUrl = "https://example.com/cover.png";
  doc.projects = [Project.parse({ ...doc.projects[0], imageUrl, url: "", repoUrl: "", gallery: ["https://example.com/detail.png"] })];
  const html = renderToStaticMarkup(<PortfolioView doc={doc} still />);
  expect(html).toContain("View all 2 images");
  expect(html).toContain(imageUrl);
  doc.projects[0]!.visible = false;
  expect(renderToStaticMarkup(<PortfolioView doc={doc} still />)).not.toContain(imageUrl);
});

it("limits and validates additional project images", () => {
  const project = samplePortfolio().projects[0];
  for (const gallery of [[""], ["javascript:alert(1)"], Array(6).fill("https://example.com/a.png")]) {
    expect(Project.safeParse({ ...project, gallery }).success).toBe(false);
  }
});
