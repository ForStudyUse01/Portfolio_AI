"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import type { Group, Mesh } from "three";

export type SceneKind = "metal" | "field";

/** Obsidian: one slowly turning metal knot under two controlled lights. */
function Metal({ color, still }: { color: string; still: boolean }) {
  const mesh = useRef<Mesh>(null);
  useFrame(({ pointer }, delta) => {
    const m = mesh.current;
    if (!m || still) return;
    m.rotation.y += delta * 0.18;
    m.rotation.x += (pointer.y * -0.35 - m.rotation.x) * 0.04;
  });
  return (
    <>
      <ambientLight intensity={0.35} />
      <directionalLight position={[3, 4, 5]} intensity={3.2} color="#ffffff" />
      <directionalLight position={[-5, -1, 2]} intensity={2.4} color={color} />
      <pointLight position={[0, -3, 3]} intensity={14} color="#8fa6c8" />
      <mesh ref={mesh} rotation={[0.35, 0.5, 0]}>
        <torusKnotGeometry args={[1.15, 0.36, 220, 36, 2, 3]} />
        <meshStandardMaterial color="#b9bfc9" metalness={0.92} roughness={0.26} />
      </mesh>
    </>
  );
}

/** Creative: a field of solids that leans toward the pointer. */
function Field({ color, still }: { color: string; still: boolean }) {
  const group = useRef<Group>(null);
  const items = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => {
        // Deterministic golden-angle spread, so server and every reload agree.
        const angle = i * 2.39996;
        const radius = 0.7 + Math.sqrt(i) * 0.72;
        return {
          position: [Math.cos(angle) * radius, Math.sin(angle) * radius * 0.62, -((i * 7) % 5) * 0.6] as const,
          scale: 0.14 + ((i * 13) % 7) * 0.035,
          shape: i % 3,
          accent: i % 4 === 0,
        };
      }),
    [],
  );
  useFrame(({ pointer, clock }) => {
    const g = group.current;
    if (!g || still) return;
    g.rotation.y += (pointer.x * 0.4 - g.rotation.y) * 0.04;
    g.rotation.x += (pointer.y * -0.28 - g.rotation.x) * 0.04;
    g.children.forEach((child, i) => {
      child.rotation.x = clock.elapsedTime * 0.25 + i;
      child.rotation.y = clock.elapsedTime * 0.18 + i;
    });
  });
  return (
    <>
      <ambientLight intensity={0.8} />
      <directionalLight position={[2, 5, 4]} intensity={2} />
      <group ref={group}>
        {items.map((item, i) => (
          <mesh key={i} position={[...item.position]} scale={item.scale}>
            {item.shape === 0 && <icosahedronGeometry args={[1.6, 0]} />}
            {item.shape === 1 && <boxGeometry args={[2, 2, 2]} />}
            {item.shape === 2 && <torusGeometry args={[1.3, 0.45, 12, 40]} />}
            <meshStandardMaterial color={item.accent ? color : "#cfe6e0"} roughness={0.45} flatShading />
          </mesh>
        ))}
      </group>
    </>
  );
}

export default function Scene({ kind, color, still }: { kind: SceneKind; color: string; still: boolean }) {
  return (
    <Canvas
      camera={{ position: [0, 0, kind === "metal" ? 5 : 6], fov: 42 }}
      dpr={[1, 1.75]}
      frameloop={still ? "demand" : "always"}
      gl={{ antialias: true, alpha: true, powerPreference: "low-power" }}
    >
      {kind === "metal" ? <Metal color={color} still={still} /> : <Field color={color} still={still} />}
    </Canvas>
  );
}
