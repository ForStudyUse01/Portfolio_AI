import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { checkModel } from "@/lib/model-file";
import { buildPublicSnapshot } from "@/lib/portfolio/publish";
import { samplePortfolio } from "@/lib/portfolio/sample";
import { PortfolioDoc } from "@/lib/portfolio/schema";

it("accepts the bundled GLB and rejects GLBs that refer to external assets", () => {
  const sample = Uint8Array.from(readFileSync("public/orbit-lamp.glb"));
  expect(() => checkModel(sample.buffer)).not.toThrow();
  const json = new TextEncoder().encode(JSON.stringify({
    asset: { version: "2.0" }, meshes: [{}], buffers: [{ uri: "https://example.test/mesh.bin" }],
  }));
  const file = new ArrayBuffer(20 + json.length);
  const view = new DataView(file);
  [0x46546c67, 2, file.byteLength, json.length, 0x4e4f534a].forEach((part, i) => view.setUint32(4 * i, part, true));
  new Uint8Array(file, 20).set(json);
  expect(() => checkModel(file)).toThrow(/embedded/);
});

it("keeps model references with visible projects and excludes hidden ones", () => {
  const draft = samplePortfolio();
  const project = draft.projects[0]!;
  project.model = { name: "Demo", url: "/files/portfolio-models/owner/1234.glb" };
  const saved = PortfolioDoc.parse(draft);
  expect(buildPublicSnapshot(saved).projects[0]!.model).toEqual(project.model);
  saved.projects[0]!.visible = false;
  expect(buildPublicSnapshot(saved).projects.some(item => item.model)).toBe(false);
});
