import {
  AmbientLight, Box3, Color, DirectionalLight, Group, Material, Mesh, PerspectiveCamera, Scene, Texture, Vector3, WebGLRenderer,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { checkModel, MODEL_BYTES } from "@/lib/model-file";
import { readBoundedBody } from "@/lib/security/body";

export type ViewerControls = {
  orbit: (direction: -1 | 1) => void;
  zoom: (factor: number) => void;
  reset: () => void;
  spin: (enabled: boolean) => void;
};

function disposeObject(root: Group) {
  const disposed = new Set<object>();
  const dispose = (asset: { dispose(): void }) => {
    if (disposed.has(asset)) return;
    disposed.add(asset);
    asset.dispose();
  };
  root.traverse(object => {
    if (!(object instanceof Mesh)) return;
    if (object.geometry) dispose(object.geometry);
    const materials: Material[] = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of materials) {
      for (const value of Object.values(material)) {
        if (value instanceof Texture) {
          const bitmap = value.source.data;
          if (typeof ImageBitmap !== "undefined" && bitmap instanceof ImageBitmap && !disposed.has(bitmap)) {
            bitmap.close();
            disposed.add(bitmap);
          }
          dispose(value);
        }
      }
      dispose(material);
    }
  });
}

export function mountModel(host: HTMLElement, url: string, ready: (controls: ViewerControls) => void, fail: (message: string) => void) {
  const renderer = new WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.domElement.setAttribute("aria-hidden", "true");
  host.append(renderer.domElement);
  const scene = new Scene();
  const camera = new PerspectiveCamera(38, 1, .01, 100);
  const orbit = new OrbitControls(camera, renderer.domElement);
  orbit.enablePan = false;
  orbit.minDistance = 2;
  orbit.maxDistance = 12;
  orbit.autoRotateSpeed = 1.5;
  const key = new DirectionalLight(new Color("#fff0dc"), 3);
  key.position.set(3, 5, 4);
  const fill = new DirectionalLight(new Color("#c0d8ff"), 2);
  fill.position.set(-3, 1, -4);
  scene.add(key, fill, new AmbientLight(0xffffff, 2));
  const task = new AbortController();
  let model: Group | undefined;
  let failed = false;
  const render = () => { if (!failed) renderer.render(scene, camera); };
  const resize = () => {
    const width = Math.max(1, host.clientWidth), height = Math.max(1, host.clientHeight);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    render();
  };
  function error(message: string) {
    if (failed || task.signal.aborted) return;
    failed = true;
    renderer.setAnimationLoop(null);
    fail(message);
  }
  const lost = () => error("The graphics context was lost. Try reopening the model.");
  renderer.domElement.addEventListener("webglcontextlost", lost);
  orbit.addEventListener("change", render);
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();

  void (async () => {
    const response = await fetch(url, { signal: task.signal });
    if (!response.ok) throw new Error("The model file could not be downloaded.");
    const bytes = await readBoundedBody(response, MODEL_BYTES);
    if (!bytes) throw new Error("This model exceeds the viewer’s size limit.");
    checkModel(bytes.buffer);
    const gltf = await new GLTFLoader().parseAsync(bytes.buffer, "");
    if (task.signal.aborted || failed) { disposeObject(gltf.scene); return; }
    model = gltf.scene;
    const bounds = new Box3().setFromObject(model);
    const size = bounds.getSize(new Vector3()).length();
    if (!Number.isFinite(size) || size <= 0) throw new Error("This model has no visible geometry.");
    const pivot = new Group();
    pivot.add(model);
    model.position.sub(bounds.getCenter(new Vector3()));
    pivot.scale.setScalar(3.1 / size);
    scene.add(pivot);
    const distance = Math.min(10, Math.max(4.6, 4.6 / camera.aspect));
    camera.position.set(.52, .38, 1).setLength(distance);
    orbit.update();
    orbit.saveState();
    render();
    ready({
      orbit(direction) {
        camera.position.applyAxisAngle(camera.up, direction * Math.PI / 8);
        orbit.update();
      },
      zoom(factor) {
        camera.position.setLength(Math.max(orbit.minDistance, Math.min(orbit.maxDistance, camera.position.length() * factor)));
        orbit.update();
      },
      reset: () => orbit.reset(),
      spin(enabled) {
        orbit.autoRotate = enabled;
        renderer.setAnimationLoop(enabled ? () => { orbit.update(); render(); } : null);
      },
    });
  })().catch(cause => error(cause instanceof Error ? cause.message : "The model could not be opened."));

  return () => {
    task.abort();
    observer.disconnect();
    orbit.dispose();
    renderer.setAnimationLoop(null);
    renderer.domElement.removeEventListener("webglcontextlost", lost);
    if (model) disposeObject(model);
    renderer.dispose();
    renderer.forceContextLoss();
    renderer.domElement.remove();
  };
}
