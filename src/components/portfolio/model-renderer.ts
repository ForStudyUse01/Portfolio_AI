import {
  AmbientLight, AnimationMixer, Box3, Color, DirectionalLight, Group, Material, Mesh, PerspectiveCamera, Raycaster, Scene, Texture, Vector2, Vector3, WebGLRenderer,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { checkModel, MODEL_BYTES } from "@/lib/model-file";
import { DEFAULT_MODEL_LIGHT, type HotspotAnchor, type ModelLighting } from "@/lib/portfolio/model-presentation";
import { readBoundedBody } from "@/lib/security/body";

export type Marker = { x: number; y: number; visible: boolean };
export type ViewerControls = {
  clips: { name: string; duration: number }[];
  animation: (index: number, play: boolean, restart?: boolean) => void;
  light: (lighting: ModelLighting) => void;
  pick: (x: number, y: number) => HotspotAnchor | undefined;
  markers: (anchors: HotspotAnchor[], update: (markers: Marker[]) => void) => void;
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
  const ambient = new AmbientLight(0xffffff, DEFAULT_MODEL_LIGHT.ambient);
  scene.add(key, fill, ambient);
  const task = new AbortController();
  let model: Group | undefined;
  let failed = false;
  const meshes: Mesh[] = [];
  const point = new Vector3();
  const ray = new Raycaster();
  let anchors: HotspotAnchor[] = [];
  let updateMarkers: ((markers: Marker[]) => void) | undefined;
  let mixer: AnimationMixer | undefined;
  let playing = false;
  let last = 0;
  const render = () => {
    if (failed) return;
    renderer.render(scene, camera);
    if (!updateMarkers || !anchors.length) return;
    updateMarkers(anchors.map(anchor => {
      const mesh = meshes[anchor.mesh];
      if (!mesh) return { x: 0, y: 0, visible: false };
      const projected = mesh.localToWorld(point.fromArray(anchor.point)).project(camera);
      return {
        x: (projected.x + 1) * 50,
        y: (1 - projected.y) * 50,
        visible: Math.abs(projected.x) < .96 && Math.abs(projected.y) < .94 && Math.abs(projected.z) <= 1,
      };
    }));
  };
  function syncLoop() {
    if (!playing && !orbit.autoRotate) {
      renderer.setAnimationLoop(null);
      last = 0;
      return;
    }
    renderer.setAnimationLoop(now => {
      const delta = last ? Math.min(.05, (now - last) / 1000) : 0;
      last = now;
      if (playing) mixer?.update(delta);
      if (orbit.autoRotate) orbit.update(delta);
      render();
    });
  }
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
    const centered = new Group();
    centered.position.copy(bounds.getCenter(new Vector3())).negate();
    centered.add(model);
    pivot.add(centered);
    model.traverse(object => { if (object instanceof Mesh) meshes.push(object); });
    mixer = new AnimationMixer(model);
    const actions = gltf.animations.map(clip => mixer!.clipAction(clip));
    let selected = -1;
    pivot.scale.setScalar(3.1 / size);
    scene.add(pivot);
    const distance = Math.min(10, Math.max(4.6, 4.6 / camera.aspect));
    camera.position.set(.52, .38, 1).setLength(distance);
    orbit.update();
    orbit.saveState();
    render();
    ready({
      clips: gltf.animations.map((clip, index) => ({ name: clip.name || "Animation " + (index + 1), duration: clip.duration })),
      animation(index, play, restart) {
        const action = actions[index];
        if (!action) return;
        if (index !== selected || restart) {
          mixer!.stopAllAction();
          action.reset().play();
          selected = index;
        }
        action.paused = !play;
        playing = play;
        mixer!.update(0);
        syncLoop();
        render();
      },
      light(lighting) {
        key.color.set(lighting.color);
        key.intensity = lighting.key;
        fill.intensity = lighting.fill;
        ambient.intensity = lighting.ambient;
        render();
      },
      pick(x, y) {
        ray.setFromCamera(new Vector2(2 * x - 1, 1 - 2 * y), camera);
        const hit = ray.intersectObjects(meshes, false)[0];
        if (!hit) return undefined;
        const mesh = meshes.indexOf(hit.object as Mesh);
        if (mesh < 0 || mesh > 1499) return undefined;
        const point = hit.object.worldToLocal(hit.point).toArray();
        return { mesh, point };
      },
      markers(next, update) {
        anchors = next;
        updateMarkers = update;
        render();
      },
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
        syncLoop();
      },
    });
  })().catch(cause => error(cause instanceof Error ? cause.message : "The model could not be opened."));

  return () => {
    task.abort();
    observer.disconnect();
    orbit.dispose();
    renderer.setAnimationLoop(null);
    renderer.domElement.removeEventListener("webglcontextlost", lost);
    mixer?.stopAllAction();
    if (model) {
      mixer?.uncacheRoot(model);
      disposeObject(model);
    }
    renderer.dispose();
    renderer.forceContextLoss();
    renderer.domElement.remove();
  };
}
