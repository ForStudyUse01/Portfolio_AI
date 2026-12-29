import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { PortfolioView } from "@/components/portfolio/PortfolioView";
import { samplePortfolio } from "@/lib/portfolio/sample";
import { PortfolioDoc } from "@/lib/portfolio/schema";

it("keeps cinematic scrolling opt-in and excludes thumbnails and editing surfaces", () => {
  const doc = samplePortfolio("minimal");
  const render = () => renderToStaticMarkup(<PortfolioView doc={doc} as="main" />);
  expect(render()).not.toContain("data-cinematic");
  doc.theme.cinematicScroll = true;
  expect(PortfolioDoc.parse(JSON.parse(JSON.stringify(doc))).theme.cinematicScroll).toBe(true);
  expect(render()).toContain('data-cinematic="true"');
  expect(renderToStaticMarkup(<PortfolioView doc={doc} still />)).not.toContain("data-cinematic");
  expect(renderToStaticMarkup(<PortfolioView doc={doc} editable />)).not.toContain("data-cinematic");
  doc.theme.motion = "none";
  expect(render()).not.toContain("data-cinematic");
});
