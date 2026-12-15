import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { effectsFor, TEMPLATE_EFFECTS, TRAITS, type EffectId } from "@/components/portfolio/effects/config";
import { displacementMap } from "@/components/portfolio/effects/displacement-map";
import { shards } from "@/components/portfolio/effects/glass-shatter";
import { curl } from "@/components/portfolio/effects/page-curl";
import { pourPath } from "@/components/portfolio/effects/pour-scroll";
import { skyAt } from "@/components/portfolio/effects/sunset-scroll";
import { PortfolioView } from "@/components/portfolio/PortfolioView";
import { sampleShowcase } from "@/lib/portfolio/sample";
import { TEMPLATE_IDS } from "@/lib/portfolio/schema";

const desktop = { motion: "subtle", editable: false, reduced: false, finePointer: true } as const;

/** The server markup of a showcase page whose projects all have pictures. */
function page(id: (typeof TEMPLATE_IDS)[number]) {
  const doc = sampleShowcase(id);
  doc.projects = doc.projects.map((p) => ({ ...p, imageUrl: "https://example.com/shot.png" }));
  return renderToStaticMarkup(<PortfolioView doc={doc} />);
}

const classesIn = (markup: string) => new Set([...markup.matchAll(/class="([^"]*)"/g)].flatMap((m) => m[1]!.split(" ")));

describe("effect configuration", () => {
  it("uses all ten effects, each somewhere", () => {
    const used = new Set(Object.values(TEMPLATE_EFFECTS).flatMap((uses) => uses.map((u) => u.effect)));
    expect([...used].sort()).toEqual((Object.keys(TRAITS) as EffectId[]).sort());
  });

  it.each(TEMPLATE_IDS)("%s renders every class its effects look for", (id) => {
    expect(TEMPLATE_EFFECTS[id].length).toBeGreaterThan(0);
    const classes = classesIn(page(id));
    for (const { effect, target } of TEMPLATE_EFFECTS[id]) {
      for (const [, name] of target.matchAll(/\.([\w-]+)/g)) expect(classes.has(name!), `${effect} .${name}`).toBe(true);
    }
  });

  it("adds nothing to the server page", () => {
    for (const id of TEMPLATE_IDS) expect([...classesIn(page(id))].filter((name) => name.startsWith("fx-"))).toEqual([]);
  });

  it("runs nothing when the owner turned motion off", () => {
    for (const id of TEMPLATE_IDS) expect(effectsFor(id, { ...desktop, motion: "none" })).toEqual([]);
  });

  it("keeps only motionless forms in the editor and with reduced motion", () => {
    for (const id of TEMPLATE_IDS) {
      for (const conditions of [{ ...desktop, editable: true }, { ...desktop, reduced: true }]) {
        for (const { effect } of effectsFor(id, conditions)) expect(TRAITS[effect].still, `${id} ${effect}`).toBe(true);
      }
    }
  });

  it("leaves pointer effects off touch screens", () => {
    for (const id of TEMPLATE_IDS) {
      for (const { effect } of effectsFor(id, { ...desktop, finePointer: false })) expect(TRAITS[effect].pointer).toBeFalsy();
    }
  });
});

describe("effect geometry", () => {
  it("cuts glass into pieces that still cover the whole pane", () => {
    const pieces = shards(300, 200, 20);
    expect(pieces).toHaveLength(20);
    const total = pieces.reduce(
      (sum, { points }) =>
        sum + Math.abs(points.reduce((s, p, i) => s + p.x * points[(i + 1) % points.length]!.y - points[(i + 1) % points.length]!.x * p.y, 0)) / 2,
      0,
    );
    expect(total).toBeCloseTo(300 * 200, 0);
  });

  it("never pours deeper than the margin it was given", () => {
    for (const p of [0, 0.5, 1]) {
      const depths = [...pourPath(800, 60, p).matchAll(/L[\d.]+ ([\d.]+)/g)].map((m) => Number(m[1]));
      expect(depths.length).toBeGreaterThan(90);
      expect(Math.max(...depths)).toBeLessThanOrEqual(60);
    }
  });

  it("turns a page through to the other side", () => {
    let previous = 0;
    for (let t = 0.1; t < 1; t += 0.1) {
      const fold = curl(400, 300, { x: 400 - 800 * t, y: 300 - Math.sin(Math.PI * t) * 80 - 1 })!;
      expect(fold.progress).toBeGreaterThan(previous);
      expect(fold.flap.length).toBeGreaterThanOrEqual(3);
      for (const point of [...fold.flap, ...fold.under]) expect(Number.isFinite(point.x + point.y)).toBe(true);
      previous = fold.progress;
    }
  });

  it("bends only inside the glass, and mirrors across it", () => {
    const size = 32;
    const map = displacementMap({ width: 100, height: 100, radius: 50, depth: 20 }, size);
    expect([...map.slice(0, 4)]).toEqual([128, 128, 128, 0]);
    const left = (16 * size + 2) * 4;
    const right = (16 * size + size - 3) * 4;
    expect(map[left]! - 128).toBeGreaterThan(20);
    expect(Math.abs(map[left]! + map[right]! - 255)).toBeLessThanOrEqual(1);
  });

  it("keeps the sunset inside the product's colours", () => {
    expect(skyAt(0)).toEqual([201, 211, 238]);
    expect(skyAt(0.55)).toEqual([43, 68, 224]);
    expect(skyAt(1)).toEqual([16, 27, 45]);
  });
});
