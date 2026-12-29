import { expect, it } from "vitest";
import { waveStrength } from "@/components/portfolio/effects/liquid-glass";
import { PortfolioDoc } from "@/lib/portfolio/schema";
import { samplePortfolio } from "@/lib/portfolio/sample";

it("alternates ripple direction and returns to neutral at the perimeter", () => {
  expect(waveStrength(0)).toBe(0);
  expect(waveStrength(.1)).toBeGreaterThan(0);
  expect(waveStrength(.3)).toBeLessThan(0);
  expect(Math.abs(waveStrength(.85))).toBeLessThan(.1);
  expect(Math.abs(waveStrength(1))).toBe(0);
  expect(Math.abs(waveStrength(Math.SQRT2))).toBe(0);
});

it("leaves older documents unchanged and saves each effect independently", () => {
  const doc = samplePortfolio("minimal");
  const settings = ["particles", "cursorTrail", "liquidImages"] as const;
  for (const key of settings) {
    expect(PortfolioDoc.parse(doc).theme[key]).toBeUndefined();
    const saved = PortfolioDoc.parse({ ...doc, theme: { ...doc.theme, [key]: true } });
    expect(settings.filter(name => saved.theme[name])).toEqual([key]);
  }
});
