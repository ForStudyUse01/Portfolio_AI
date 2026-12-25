"use client";

import { useEffect, useRef, useState } from "react";
import type { PortfolioDoc } from "@/lib/portfolio/schema";
import { cn } from "@/lib/cn";
import { PortfolioView } from "./PortfolioView";

/** A non-interactive miniature: the real template rendered wide, then scaled to fit. */
export function ScaledPreview({
  doc,
  width = 1100,
  height = 420,
  className,
  label,
}: {
  doc: PortfolioDoc;
  width?: number;
  height?: number;
  className?: string;
  label: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);

  useEffect(() => {
    if (!box.current) return;
    const observer = new ResizeObserver(([entry]) => setScale(entry.contentRect.width / width));
    observer.observe(box.current);
    return () => observer.disconnect();
  }, [width]);

  return (
    <div ref={box} className={cn("relative overflow-hidden", className, scale === 0 && "animate-pulse bg-sunken")} style={{ height }} role="img" aria-label={label}>
      {scale > 0 && (
        <div
          inert
          style={{ width, height: height / scale, transform: `scale(${scale})`, transformOrigin: "top left", overflow: "hidden" }}
        >
          <PortfolioView doc={{ ...doc, theme: { ...doc.theme, scene3d: false, motion: "none" } }} still />
        </div>
      )}
    </div>
  );
}
