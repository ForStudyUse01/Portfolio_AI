"use client";

import { useEffect, useRef } from "react";

/** Shares the page wipe. CSS always finishes even if hydration or fonts fail. */
export function Intro({ name }: { name: string }) {
  const curtain = useRef<HTMLDivElement>(null);
  const parts = name.trim().split(/\s+/);
  const initials = [parts[0], parts.length > 1 ? parts.at(-1) : ""]
    .map((part) => Array.from(part ?? "")[0] ?? "").join("").toUpperCase();
  useEffect(() => {
    const node = curtain.current;
    if (!node?.getAnimations || typeof CSSAnimation === "undefined" || document.fonts?.status !== "loading") return;
    // Only extend a wipe that has not yet started. Never cover the page again.
    if (!node.getAnimations({ subtree: true }).some((a) =>
      a instanceof CSSAnimation && a.animationName === "pf-wipe" &&
      a.effect?.getComputedTiming().progress === 0)) return;
    node.dataset.waiting = "";
    void document.fonts.ready.then(() => { delete node.dataset.waiting; });
  }, []);
  return (
    <div className="pf-curtain" data-intro="" ref={curtain} aria-hidden="true">
      <span className="pf-intro-mark">{initials || "✦"}</span>
    </div>
  );
}
