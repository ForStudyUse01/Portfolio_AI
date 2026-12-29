export const MODEL_BUCKET = "portfolio-models";
export const MODEL_BYTES = 15 * 1024 * 1024;
export const MODEL_MIME = "model/gltf-binary";

/** Accept only GLB 2 containers with embedded resources, before the renderer parses them. */
export function checkModel(buffer: ArrayBuffer) {
  if (buffer.byteLength < 20 || buffer.byteLength > MODEL_BYTES) throw new Error("Choose a GLB model up to 15 MB.");
  const data = new DataView(buffer);
  if (data.getUint32(0, true) !== 0x46546c67 || data.getUint32(4, true) !== 2 ||
      data.getUint32(8, true) !== buffer.byteLength || data.getUint32(16, true) !== 0x4e4f534a) {
    throw new Error("Choose a valid glTF 2.0 binary (.glb) file.");
  }
  const size = data.getUint32(12, true);
  if (size > buffer.byteLength - 20 || size > 2_000_000) throw new Error("The model contains too much metadata.");
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, size)));
  if (json?.asset?.version !== "2.0" || !Array.isArray(json.meshes) || !json.meshes.length) {
    throw new Error("The model needs at least one mesh.");
  }
  for (const entry of [...(json.buffers ?? []), ...(json.images ?? [])]) {
    if (entry.uri != null) throw new Error("Export a self-contained GLB with all textures embedded.");
  }
  if ((json.nodes?.length ?? 0) > 1500 || (json.images?.length ?? 0) > 32 ||
      (json.meshes?.length ?? 0) > 500 || (json.accessors ?? []).some((accessor: { count?: number }) => (accessor.count ?? 0) > 1_500_000)) {
    throw new Error("Simplify the model before uploading it.");
  }
  const unsupported = ["KHR_draco_mesh_compression", "EXT_meshopt_compression", "KHR_texture_basisu"];
  if (unsupported.some(extension => json.extensionsRequired?.includes(extension))) {
    throw new Error("Export without Draco, Meshopt, or KTX2 compression.");
  }
}
