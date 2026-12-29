import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { PortfolioView } from "@/components/portfolio/PortfolioView";
import { samplePortfolio } from "@/lib/portfolio/sample";
import { PortfolioDoc, TEMPLATE_IDS } from "@/lib/portfolio/schema";

it.each(TEMPLATE_IDS)("keeps the %s introduction opt-in and preserves the name", (id) => {
  const doc = samplePortfolio(id);
  doc.profile.name = "Amélie 王";
  Object.assign(doc.theme, { preloader: true, splitText: true, interactiveBackground: true, pageTransitions: true });
  const saved = PortfolioDoc.parse(JSON.parse(JSON.stringify(doc)));
  expect(saved.theme.interactiveBackground).toBe(true);
  const html = renderToStaticMarkup(<PortfolioView doc={saved} as="main" />);
  expect(html.match(/class="pf-curtain"/g)).toHaveLength(1);
  expect(html).toContain('class="pf-intro-mark">A王');
  const heading = html.match(/<h1[^>]*>(.*?)<\/h1>/)?.[1];
  expect(heading).toContain("pf-word");
  expect(heading?.replace(/<[^>]+>/g, "")).toBe(doc.profile.name);
});

it("leaves text intact in the editor, thumbnails and motion-free pages", () => {
  const doc = samplePortfolio("signal");
  for (const props of [{ still: true }, { editable: true }, {}]) {
    if (!Object.keys(props).length) doc.theme.motion = "none";
    const html = renderToStaticMarkup(<PortfolioView doc={doc} as="main" {...props} />);
    expect(html).not.toContain("pf-intro-mark");
    expect(html).not.toContain('class="pf-word"');
  }
});
