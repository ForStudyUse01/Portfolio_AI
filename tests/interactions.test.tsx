import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { PortfolioView } from "@/components/portfolio/PortfolioView";
import { samplePortfolio } from "@/lib/portfolio/sample";
import { PortfolioDoc } from "@/lib/portfolio/schema";

it("keeps pointer effects and page transitions independent in saved drafts", () => {
  const doc = samplePortfolio("minimal");
  expect(PortfolioDoc.parse(doc).theme.pointerEffects).toBeUndefined();
  for (const pointerEffects of [true, false]) {
    doc.theme.pointerEffects = pointerEffects;
    doc.theme.pageTransitions = !pointerEffects;
    const saved = PortfolioDoc.parse(JSON.parse(JSON.stringify(doc)));
    expect(saved.theme.pointerEffects).toBe(pointerEffects);
    expect(saved.theme.pageTransitions).toBe(!pointerEffects);
  }
});

it.each(["signal", "pressbook"] as const)("only plays the %s curtain on full motion-enabled pages", (id) => {
  const doc = samplePortfolio(id);
  expect(renderToStaticMarkup(<PortfolioView doc={doc} as="main" />)).toContain("pf-curtain");
  expect(renderToStaticMarkup(<PortfolioView doc={doc} />)).not.toContain("pf-curtain");
  expect(renderToStaticMarkup(<PortfolioView doc={doc} as="main" editable />)).not.toContain("data-transitions");
  expect(renderToStaticMarkup(<PortfolioView doc={doc} as="main" still />)).not.toContain("data-transitions");
  doc.theme.motion = "none";
  expect(renderToStaticMarkup(<PortfolioView doc={doc} as="main" />)).not.toContain("data-transitions");
});
