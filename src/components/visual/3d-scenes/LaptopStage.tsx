"use client";

import { Component, lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { asset } from "@/lib/preview";

const LaptopScene = lazy(() => import("./LaptopScene"));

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
 * The one 3D object in the product. A rendered still is always in the page; the
 * live model replaces it only when it is on screen, WebGL works and 3D is on.
 * Decorative: the page is complete without it.
 */
export function LaptopStage({
  title,
  subtitle,
  live = true,
  animate = true,
}: {
  /** Shown on the live model's screen. */
  title: string;
  subtitle: string;
  live?: boolean;
  animate?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [ready, setReady] = useState(false);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    if (!live) return;
    setReduced(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    const canvas = document.createElement("canvas");
    if (!canvas.getContext("webgl2") && !canvas.getContext("webgl")) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setVisible(entry.isIntersecting);
        if (!entry.isIntersecting) setReady(false);
      },
      { rootMargin: "120px" },
    );
    if (box.current) observer.observe(box.current);
    return () => {
      observer.disconnect();
      setVisible(false);
      setReady(false);
    };
  }, [live]);

  const onReady = useCallback(() => setReady(true), []);

  return (
    <div ref={box} className="pf-stage" data-ready={ready || undefined} aria-hidden>
      <img className="pf-stage-poster" src={asset("/assets/images/classic-laptop-poster.webp")} alt="" width={1200} height={900} />
      {live && visible && (
        <div className="pf-stage-canvas">
          <Quiet>
            <Suspense fallback={null}>
              <LaptopScene still={reduced || !animate} onReady={onReady} title={title} subtitle={subtitle} />
            </Suspense>
          </Quiet>
        </div>
      )}
    </div>
  );
}
