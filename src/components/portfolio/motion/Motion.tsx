"use client";

import { AnimatePresence, motion, useMotionValue, useSpring } from "framer-motion";
import { ArrowUp } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { TemplateId, Theme } from "@/lib/portfolio/schema";
import { createMotion, type Controller } from "./engine";
import { RECIPES } from "./recipes";

/**
 * The first child of a portfolio. Runs the template's scroll motion on the
 * markup around it and shows reading progress and a way back to the top.
 */
export function Motion({ template, level, chrome, smooth }: { smooth?: boolean; template: TemplateId; level: Theme["motion"]; chrome: boolean }) {
  const anchor = useRef<HTMLDivElement>(null);
  const wheel = useRef<import("lenis").default | undefined>(undefined);
  const controller = useRef<Controller | null>(null);
  const [deep, setDeep] = useState(false);
  const progress = useMotionValue(0);
  const bar = useSpring(progress, { stiffness: 220, damping: 34, restDelta: 0.001 });

  useLayoutEffect(() => {
    const root = anchor.current?.parentElement;
    if (!root) return;
    const next = createMotion(root, {
      recipe: RECIPES[template],
      scrollTo: (goal) => {
        if (!wheel.current) return false;
        wheel.current.scrollTo(goal);
        return true;
      },
      level,
      onScroll: (state) => {
        progress.set(state.progress);
        setDeep(state.deep);
      },
    });
    controller.current = next;
    return () => {
      controller.current = null;
      next.destroy();
    };
  }, [template, level, progress]);

  // The editor re-renders the page as the owner types: pick up what is new.
  useLayoutEffect(() => controller.current?.scan());

  // Late web fonts and images move things after the first pass.
  useEffect(() => {
    let live = true;
    void document.fonts?.ready.then(() => live && controller.current?.scan());
    return () => {
      live = false;
    };
  }, [template]);

  // Enhance full-page wheel input only. Touch, keyboard, editor panes and dialogs
  // keep native scrolling. Stop inertia before following a link or opening a gallery.
  useEffect(() => {
    if (!smooth) return;
    const query = window.matchMedia("(prefers-reduced-motion: no-preference) and (pointer: fine)");
    let revision = 0;
    const sync = () => {
      const current = ++revision;
      wheel.current?.destroy();
      wheel.current = undefined;
      if (!query.matches) return;
      void import("lenis").then(({ default: Lenis }) => {
        if (revision !== current) return;
        wheel.current = new Lenis({
          autoRaf: true,
          lerp: level === "lively" ? 0.105 : 0.16,
          allowNestedScroll: true,
          virtualScroll: ({ event, deltaX, deltaY }) =>
            event instanceof WheelEvent && !event.ctrlKey && !event.shiftKey &&
            Math.abs(deltaY) > Math.abs(deltaX) && !document.querySelector("dialog[open]"),
        });
      }).catch(() => { /* Native scrolling remains available. */ });
    };
    const seek = (event: Event) => {
      if (!wheel.current || !(event instanceof CustomEvent) || typeof event.detail?.y !== "number") return;
      event.preventDefault();
      wheel.current.scrollTo(event.detail.y, { immediate: event.detail.immediate, lerp: .18 });
    };
    const root = anchor.current?.parentElement;
    root?.addEventListener("pf-seek", seek);
    const interrupt = () => wheel.current?.scrollTo(window.scrollY, { immediate: true, force: true });
    sync();
    query.addEventListener("change", sync);
    window.addEventListener("pointerdown", interrupt, true);
    window.addEventListener("keydown", interrupt, true);
    return () => {
      revision++;
      wheel.current?.destroy();
      wheel.current = undefined;
      root?.removeEventListener("pf-seek", seek);
      query.removeEventListener("change", sync);
      window.removeEventListener("pointerdown", interrupt, true);
      window.removeEventListener("keydown", interrupt, true);
    };
  }, [smooth, level]);

  const toTop = () => {
    const root = anchor.current?.parentElement;
    const reduced = level === "none" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (root && wheel.current && !reduced) return wheel.current.scrollTo(root);
    root?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
  };

  return (
    <div ref={anchor} className="pf-chrome">
      {chrome && (
        <>
          <motion.span className="pf-progress" aria-hidden style={{ scaleX: bar }} />
          <AnimatePresence>
            {deep && (
              <motion.button
                type="button"
                className="pf-top"
                aria-label="Back to top"
                title="Back to top"
                onClick={toTop}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 12 }}
                transition={{ duration: 0.2 }}
              >
                <ArrowUp aria-hidden />
              </motion.button>
            )}
          </AnimatePresence>
        </>
      )}
    </div>
  );
}
