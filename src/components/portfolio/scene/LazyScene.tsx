"use client";

import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import type { SceneKind } from "./Scene";

const Scene = lazy(() => import("./Scene"));

class Quiet extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/**
 * Loads three.js only when the scene is near the viewport and WebGL works.
 * Decorative only: the page is complete without it.
 */
export function LazyScene({ kind, color, animate = true }: { kind: SceneKind; color: string; animate?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    setReduced(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    const canvas = document.createElement("canvas");
    if (!canvas.getContext("webgl2") && !canvas.getContext("webgl")) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { rootMargin: "120px" });
    if (box.current) observer.observe(box.current);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={box} className={`pf-scene pf-scene-${kind}`} aria-hidden>
      {visible && (
        <Quiet>
          <Suspense fallback={null}>
            <Scene kind={kind} color={color} still={reduced || !animate} />
          </Suspense>
        </Quiet>
      )}
    </div>
  );
}
