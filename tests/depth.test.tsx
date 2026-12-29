import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { PortfolioView } from "@/components/portfolio/PortfolioView";
import { ringPose, RING_COUNT } from "@/components/portfolio/effects/sculpture";
import { samplePortfolio } from "@/lib/portfolio/sample";
import { PortfolioDoc } from "@/lib/portfolio/schema";

it("keeps the 3D sculpture inside the frame through a full rotation", () => {
  for (let turn = 0; turn < 48; turn++) {
    for (let i = 0; i < RING_COUNT; i++) {
      const { transform, opacity } = ringPose(i, turn * Math.PI / 24);
      const [a, b, c, d, x, y] = transform.slice(7, -1).split(" ").map(Number);
      if (Math.abs(x!) + Math.hypot(a!, c!) > 240 || Math.abs(y!) + Math.hypot(b!, d!) > 210)
        throw Error("Ring exceeds the SVG frame");
      if (!(opacity > 0 && opacity <= 1)) throw Error("Invalid ring opacity");
    }
  }
});

it("saves the depth switch separately from the interactive laptop", () => {
  const doc = samplePortfolio("signal");
  doc.theme.scene3d = false;
  const saved = PortfolioDoc.parse(JSON.parse(JSON.stringify(doc)));
  expect(renderToStaticMarkup(<PortfolioView doc={saved} still />)).toContain("data-sculpture");
  delete saved.theme.depth3d;
  expect(renderToStaticMarkup(<PortfolioView doc={saved} still />)).not.toContain("data-sculpture");
});

it("keeps hidden project images out of the 3D hero", () => {
  for (const id of ["field-journal", "title-sequence"] as const) {
    const doc = samplePortfolio(id);
    doc.theme.depth3d = true;
    doc.projects[0]!.imageUrl = "https://example.com/private-cover.jpg";
    doc.sections.find(section => section.type === "projects")!.visible = false;
    const html = renderToStaticMarkup(<PortfolioView doc={doc} />);
    expect(html).not.toContain("private-cover.jpg");
  }
});
