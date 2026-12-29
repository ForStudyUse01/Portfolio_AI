import type { Project } from "./schema";

export type ModelPresentation = NonNullable<Project["model"]>;
export type ModelHotspot = NonNullable<ModelPresentation["hotspots"]>[number];
export type HotspotAnchor = Pick<ModelHotspot, "mesh" | "point">;
export type ModelLighting = NonNullable<ModelPresentation["lighting"]>;

export const DEFAULT_MODEL_LIGHT: ModelLighting = {
  color: "#fff0dc", background: "#252f35", key: 3, fill: 2, ambient: 2,
};
