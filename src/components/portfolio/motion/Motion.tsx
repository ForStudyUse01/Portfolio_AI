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
export function Motion({ template, level, chrome }: { template: TemplateId; level: Theme["motion"]; chrome: boolean }) {
  const anchor = useRef<HTMLDivElement>(null);
  const controller = useRef<Controller | null>(null);
  const [deep, setDeep] = useState(false);
  const progress = useMotionValue(0);
  const bar = useSpring(progress, { stiffness: 220, damping: 34, restDelta: 0.001 });

  useLayoutEffect(() => {
    const root = anchor.current?.parentElement;
    if (!root) return;
    const next = createMotion(root, {
      recipe: RECIPES[template],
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

  const toTop = () => {
    const root = anchor.current?.parentElement;
    const reduced = level === "none" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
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
