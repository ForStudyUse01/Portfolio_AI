"use client";

import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef } from "react";
import {
  Box3, CanvasTexture, Mesh, MeshBasicMaterial, PMREMGenerator, RepeatWrapping, SRGBColorSpace, Vector3, type Group, type Material,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { asset } from "@/lib/preview";

/** "Classic Laptop" by Arrangemonk, Poly Haven, CC0. See docs/ASSET_CREDITS.md. */
const MODEL = asset("/assets/3d/classic_laptop/classic_laptop_1k.gltf");

/** Image-based studio lighting from three.js' RoomEnvironment, so no HDR download. */
function Studio() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    const pmrem = new PMREMGenerator(gl);
    const target = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = target.texture;
    scene.environmentIntensity = 0.75;
    invalidate();
    return () => {
      scene.environment = null;
      target.dispose();
      pmrem.dispose();
    };
  }, [gl, scene, invalidate]);
  return null;
}

/** Greedy word wrap for canvas text. */
function wrap(g: CanvasRenderingContext2D, text: string, width: number, max: number): string[] {
  const lines: string[] = [];
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = lines.length ? `${lines[lines.length - 1]} ${word}` : word;
    if (lines.length && g.measureText(next).width <= width) lines[lines.length - 1] = next;
    else lines.push(word);
  }
  return lines.slice(0, max);
}

/**
 * What the laptop's display shows: the owner's own name and headline, drawn as
 * plain canvas text. The model's UVs run from 1 to 2 across, hence the repeat.
 */
function screenTexture(title: string, subtitle: string): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 520;
  const g = canvas.getContext("2d")!;
  g.fillStyle = "#08101f";
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.textBaseline = "top";
  g.font = "500 28px ui-monospace, Consolas, monospace";
  g.fillStyle = "#93a6ff";
  g.fillText("> whoami", 44, 56);
  g.font = "600 52px ui-monospace, Consolas, monospace";
  g.fillStyle = "#eef1f7";
  let y = 122;
  for (const line of wrap(g, title, 552, 3)) {
    g.fillText(line, 44, y, 552);
    y += 66;
  }
  g.font = "400 28px ui-monospace, Consolas, monospace";
  g.fillStyle = "#b9c3d6";
  y += 22;
  for (const line of wrap(g, subtitle, 552, 4)) {
    g.fillText(line, 44, y, 552);
    y += 42;
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = RepeatWrapping;
  texture.flipY = false;
  texture.anisotropy = 8;
  return texture;
}

type Props = { still: boolean; onReady: () => void; title: string; subtitle: string };

function Laptop({ still, onReady, title, subtitle }: Props) {
  const { scene } = useLoader(GLTFLoader, MODEL);
  const rig = useRef<Group>(null);
  const invalidate = useThree((s) => s.invalidate);
  const element = useThree((s) => s.gl.domElement);
  const pointer = useRef(0);

  // Centre the model and fit it to a known width, whatever units it was authored in.
  const fit = useMemo(() => {
    const model = scene.clone(true);
    const box = new Box3().setFromObject(model);
    const size = box.getSize(new Vector3());
    model.position.sub(box.getCenter(new Vector3()));
    return { model, scale: 3.1 / Math.max(size.x, size.z) };
  }, [scene]);

  useEffect(() => {
    const texture = screenTexture(title, subtitle);
    const material = new MeshBasicMaterial({ map: texture, toneMapped: false });
    fit.model.traverse((node) => {
      if (node instanceof Mesh && (node.material as Material).name === "classic_laptop_screen") node.material = material;
    });
    material.name = "classic_laptop_screen";
    invalidate();
    return () => {
      material.dispose();
      texture.dispose();
    };
  }, [fit, title, subtitle, invalidate]);

  useEffect(() => {
    invalidate();
    // Wait for the model to be painted before the still image fades out.
    const id = setTimeout(onReady, 250);
    return () => clearTimeout(id);
  }, [invalidate, onReady]);

  useEffect(() => {
    if (still) return;
    const host = element.closest<HTMLElement>("header") ?? element;
    const move = (e: PointerEvent) => {
      const box = host.getBoundingClientRect();
      pointer.current = (e.clientX - box.left) / box.width - 0.5;
    };
    host.addEventListener("pointermove", move);
    return () => host.removeEventListener("pointermove", move);
  }, [element, still]);

  useFrame(({ camera }, delta) => {
    if (!rig.current || still) return;
    // A small turn that follows the pointer and the scroll position. No idle spinning.
    const box = element.getBoundingClientRect();
    const scrolled = Math.min(Math.max(-box.top / Math.max(box.height, 1), 0), 1);
    const target = -0.42 + pointer.current * 0.28 + scrolled * 0.35;
    const ease = 1 - Math.exp(-delta * 3);
    rig.current.rotation.y += (target - rig.current.rotation.y) * ease;
    // As the page moves on, the camera rises and pulls back, looking down at the laptop.
    camera.position.y += (1.8 + scrolled * 1.5 - camera.position.y) * ease;
    camera.position.z += (6.4 + scrolled * 0.9 - camera.position.z) * ease;
    camera.lookAt(0, -0.2, 0);
  });

  return (
    <group ref={rig} rotation={[0, -0.42, 0]} scale={fit.scale}>
      <primitive object={fit.model} />
    </group>
  );
}

export default function LaptopScene(props: Props) {
  return (
    <Canvas
      dpr={[1, 1.75]}
      frameloop={props.still ? "demand" : "always"}
      camera={{ position: [0, 1.8, 6.4], fov: 32 }}
      onCreated={({ camera }) => camera.lookAt(0, -0.2, 0)}
      gl={{ antialias: true, alpha: true }}
    >
      <directionalLight position={[3.5, 4, 2.5]} intensity={1.4} />
      <directionalLight position={[-4, 1.5, -3]} intensity={1.1} color="#7d93ff" />
      <Studio />
      <Suspense fallback={null}>
        <Laptop {...props} />
      </Suspense>
    </Canvas>
  );
}
