import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { PortfolioView } from "@/components/portfolio/PortfolioView";
import { samplePortfolio } from "@/lib/portfolio/sample";
import { PortfolioDoc, TEMPLATE_IDS } from "@/lib/portfolio/schema";

it.each(TEMPLATE_IDS)("preserves lighting and texture on %s", (id) => {
  const doc = samplePortfolio(id);
  doc.theme = { ...doc.theme, motion: "lively", backdrop: "grid", lighting: "cinematic" };
  const saved = PortfolioDoc.parse(JSON.parse(JSON.stringify(doc)));
  const html = renderToStaticMarkup(<PortfolioView doc={saved} />);
  expect(html).toContain('data-lighting="cinematic"');
  expect(html).toContain('data-backdrop="grid"');
  expect(html).toContain('data-light-drift="true"');
  expect(html).toMatch(/<header[^>]*class="[^"]*(pf-section|ds-id)/);
  expect(renderToStaticMarkup(<PortfolioView doc={saved} still />)).not.toContain("data-light-drift");
});

it("keeps older documents unlit and supports switching off a preset", () => {
  const doc = samplePortfolio("minimal");
  expect(renderToStaticMarkup(<PortfolioView doc={doc} />)).not.toContain("data-lighting");
  doc.theme.lighting = "off";
  expect(renderToStaticMarkup(<PortfolioView doc={doc} />)).not.toContain("data-lighting");
});
