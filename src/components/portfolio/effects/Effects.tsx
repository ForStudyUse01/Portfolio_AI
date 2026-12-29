"use client";

import { useEffect, useRef, useState } from "react";
import type { PortfolioDoc, TemplateId, Theme } from "@/lib/portfolio/schema";
import { effectsFor, type EffectId } from "./config";
import type { Cleanup, Env, Mount } from "./runtime";

/** Each effect is its own chunk, downloaded only by pages that use it. */
const LOADERS: Record<EffectId, () => Promise<{ mount: Mount }>> = {
  glassShatter: () => import("./glass-shatter"),
  silkPage: () => import("./silk-page"),
  flashlight: () => import("./flashlight"),
  pourScroll: () => import("./pour-scroll"),
  pondRipple: () => import("./pond-ripple"),
  photoTrail: () => import("./photo-trail"),
  sunsetScroll: () => import("./sunset-scroll"),
  followText: () => import("./follow-text"),
  bookFlip: () => import("./book-flip"),
  liquidGlass: () => import("./liquid-glass"),
};

const REDUCED = "(prefers-reduced-motion: reduce)";
const FINE = "(hover: hover) and (pointer: fine)";

/**
 * The last child of a portfolio. Runs the template's visual effects on the
 * markup around it. Nothing is rendered on the server, so the page reads the
 * same with scripts off.
 */
export function Effects({
  template,
  level,
  editable,
  theme,
  projects,
}: {
  template: TemplateId;
  level: Theme["motion"];
  editable: boolean;
  /** Colours: effects read them, so a change must restart them. */
  theme: Theme;
  projects: PortfolioDoc["projects"];
}) {
  const anchor = useRef<HTMLSpanElement>(null);
  const [media, setMedia] = useState<{ reduced: boolean; finePointer: boolean } | null>(null);
  // Strings, so that typing elsewhere in the editor does not restart anything.
  const colours = `${theme.accent} ${theme.background} ${theme.backdrop}`;
  const { videoBackground, videoPlayback, videoUrl, videoPoster, videoTrim } = theme;
  useEffect(() => {
    const root = anchor.current?.parentElement;
    if (!root || editable || !videoBackground || videoBackground === "off" || !media || media.reduced || level === "none") return;
    let live = true;
    let cleanup: Cleanup | undefined;
    void import("./video").then(({ mountVideo }) => {
      if (live) cleanup = mountVideo(root, videoBackground, videoPlayback ?? "scroll", videoUrl, videoPoster, videoTrim);
    }).catch(() => {});
    return () => { live = false; cleanup?.(); };
  }, [editable, videoBackground, videoPlayback, videoUrl, videoPoster, videoTrim?.start, videoTrim?.end, level, media, template]);
  const works = JSON.stringify(projects.filter((p) => p.visible).map((p) => ({ title: p.title, image: p.imageUrl || undefined })));

  useEffect(() => {
    const root = anchor.current?.parentElement;
    if (!root || !theme.pointerEffects || !media?.finePointer || media.reduced || editable || level === "none") return;
    let live = true;
    let remove: Cleanup | undefined;
    void import("./pointer").then(({ mountPointer }) => {
      if (live) remove = mountPointer(root, level === "lively" ? 1 : 0.65);
    }).catch(() => {});
    return () => {
      live = false;
      remove?.();
    };
  }, [theme.pointerEffects, media, editable, level, template]);

  useEffect(() => {
    if (!window.matchMedia) return;
    const queries = [window.matchMedia(REDUCED), window.matchMedia(FINE)] as const;
    const read = () => setMedia({ reduced: queries[0].matches, finePointer: queries[1].matches });
    read();
    queries.forEach((q) => q.addEventListener("change", read));
    return () => queries.forEach((q) => q.removeEventListener("change", read));
  }, []);

  useEffect(() => {
    const root = anchor.current?.parentElement;
    if (!root || !media || typeof IntersectionObserver === "undefined") return;
    const env: Env = {
      still: editable || media.reduced,
      strength: level === "lively" ? 1 : 0.75,
      works: JSON.parse(works) as Env["works"],
    };
    let live = true;
    const cleanups: Cleanup[] = [];
    if (level !== "none" && !env.still) {
      if (theme.particles) {
        import("./particles").then(({ mountParticles }) => {
          if (live) cleanups.push(mountParticles(root, env.strength));
        }).catch(() => {});
      }
      if (theme.liquidImages) {
        import("./liquid-glass").then(({ mountRipples }) => {
          if (live) cleanups.push(mountRipples(root, env.strength));
        }).catch(() => {});
      }
      if (theme.cursorTrail && media.finePointer) {
        import("./trail").then(({ mountTrail }) => {
          if (live) cleanups.push(mountTrail(root, env.strength));
        }).catch(() => {});
      }
    }
    if (theme.interactiveBackground && level !== "none" && !env.still) {
      import("./contours").then(({ mountContours }) => {
        if (live) cleanups.push(mountContours(root, media.finePointer, env.strength));
      }).catch(() => {});
    }
    if (theme.depth3d && level !== "none" && !env.still) {
      import("./depth").then(({ mountDepth }) => {
        if (live) cleanups.push(mountDepth(root, media.finePointer, env.strength));
      }).catch(() => {});
    }
    for (const use of effectsFor(template, { motion: level, editable, ...media })) {
      // The letter overlay measures static glyphs and would duplicate moving words.
      if (theme.splitText && use.effect === "followText") continue;
      if (theme.liquidImages && use.options?.variant === "lens") continue;
      LOADERS[use.effect]()
        .then(({ mount }) => {
          if (live) cleanups.push(mount(root, use.target, env, use.options ?? {}));
        })
        // An effect is decoration: if it cannot load, the page stays as it is.
        .catch(() => {});
    }
    return () => {
      live = false;
      cleanups.forEach((cleanup) => cleanup());
    };
  }, [template, level, editable, media, works, colours, theme.depth3d, theme.interactiveBackground, theme.splitText,
    theme.particles, theme.liquidImages, theme.cursorTrail]);

  return <span ref={anchor} hidden data-pf-effects />;
}
