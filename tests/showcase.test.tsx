import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { PortfolioView } from "@/components/portfolio/PortfolioView";
import { samplePortfolio } from "@/lib/portfolio/sample";
import { PortfolioDoc, TEMPLATE_IDS } from "@/lib/portfolio/schema";

it.each(TEMPLATE_IDS)("renders visible projects once in the optional %s showcase", (id) => {
  const doc = samplePortfolio(id);
  doc.theme.horizontalProjects = true;
  const saved = PortfolioDoc.parse(doc);
  const render = () => renderToStaticMarkup(<PortfolioView doc={saved} as="main" />);
  const html = render();
  expect(html).toContain("pf-reel-track");
  expect(html.match(/class="pf-slide-copy"/g)).toHaveLength(2);
  saved.projects[1]!.visible = false;
  const single = render();
  expect(single).not.toContain("pf-reel-track");
  expect(single).not.toContain(saved.projects[1]!.title);
  expect(single).toContain(saved.projects[0]!.title);
});
