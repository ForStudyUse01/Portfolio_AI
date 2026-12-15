import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RECIPES } from "@/components/portfolio/motion/recipes";
import { PortfolioView } from "@/components/portfolio/PortfolioView";
import { buildPublicSnapshot } from "@/lib/portfolio/publish";
import { samplePortfolio } from "@/lib/portfolio/sample";
import { TEMPLATE_IDS } from "@/lib/portfolio/schema";

describe.each(TEMPLATE_IDS)("%s template", (id) => {
  const doc = samplePortfolio(id);
  const content = [doc.profile.name, "Ledgerline", "Northwind Pay", "University of Lagos", "PostgreSQL", "mira@example.com"];

  it("renders every part of the same document", () => {
    const html = renderToStaticMarkup(<PortfolioView doc={doc} />);
    for (const text of content) expect(html).toContain(text);
    expect(html).toContain("https://github.com/example");
  });

  it("exposes edit boundaries only inside the editor", () => {
    expect(renderToStaticMarkup(<PortfolioView doc={doc} />)).not.toContain("data-ai-");
    const editable = renderToStaticMarkup(<PortfolioView doc={doc} editable />);
    for (const element of ["hero.heading", "project.ledger", "project.ledger.title"]) {
      expect(editable).toContain(`data-ai-id="${element}"`);
    }
  });

  it("is readable before any script runs", () => {
    const html = renderToStaticMarkup(<PortfolioView doc={doc} />);
    // The motion engine hides content only in a browser that can also show it again.
    expect(html).not.toContain("data-m=");
    expect(html).not.toContain("data-live");
    expect(RECIPES[id].reveal.length).toBeGreaterThan(0);
  });

  it("leaves scroll motion out of pictures of the page", () => {
    expect(renderToStaticMarkup(<PortfolioView doc={doc} still />)).not.toContain("pf-chrome");
  });

  it("escapes text and omits hidden content", () => {
    const hostile = {
      ...doc,
      profile: { ...doc.profile, name: '<img src=x onerror="alert(1)">' },
      sections: doc.sections.map((s) => (s.id === "experience" ? { ...s, visible: false } : s)),
    };
    const html = renderToStaticMarkup(<PortfolioView doc={buildPublicSnapshot(hostile)} />);
    expect(html).not.toContain("<img src=x");
    expect(html).not.toContain("Northwind Pay");
  });
});

it("gives every template its own scroll motion", () => {
  const shapes = TEMPLATE_IDS.map((id) => JSON.stringify(RECIPES[id]));
  expect(new Set(shapes).size).toBe(TEMPLATE_IDS.length);
});
