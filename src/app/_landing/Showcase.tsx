"use client";

import { motion, useInView, useReducedMotion } from "framer-motion";
import Link from "next/link";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { PortfolioView, TEMPLATES } from "@/components/portfolio/PortfolioView";
import { ScaledPreview } from "@/components/portfolio/ScaledPreview";
import { SiteHeader } from "@/components/SiteHeader";
import { Button } from "@/components/ui";
import { Marquee } from "@/components/visual/animations/marquee";
import { applyOperations, type ChangeOperation } from "@/lib/portfolio/changes";
import { samplePortfolio } from "@/lib/portfolio/sample";
import { TEMPLATE_IDS, type TemplateId } from "@/lib/portfolio/schema";
import { isStaticPreview } from "@/lib/preview";
import { cn } from "@/lib/cn";
import { Magnetic, TiltIn } from "./Motion";

const SAMPLE_NAME = "Mira Okafor";

const DEMOS: { instruction: string; target: string; label: string; ops: ChangeOperation[] }[] = [
  {
    instruction: "Make my name smaller and more elegant",
    target: "hero.heading",
    label: "Hero heading",
    ops: [{ op: "set_style", target: "hero.heading", style: { fontScale: 0.7, font: "serif", weight: 400, italic: true } }],
  },
  {
    instruction: "Put projects on a navy background",
    target: "projects",
    label: "Projects section",
    ops: [{ op: "set_style", target: "projects", style: { background: "#0e1a30" } }],
  },
  {
    instruction: "Make this card stand out",
    target: "project.ledger",
    label: "Project card: Ledgerline",
    ops: [{ op: "set_style", target: "project.ledger", style: { background: "#2b44e0", corners: "round" } }],
  },
];

/** The visitor's name, as large as the card allows: 6rem at most, smaller when it would overflow. */
function TitleName({ text, stagger }: { text: string; stagger?: boolean }) {
  const line = useRef<HTMLParagraphElement>(null);
  const word = useRef<HTMLSpanElement>(null);

  const fit = () => {
    const box = line.current;
    if (!box || !word.current) return;
    box.style.fontSize = "6rem";
    // Measure at the final letter width; the entrance starts narrow and would report too little.
    word.current.style.fontStretch = "140%";
    const width = word.current.getBoundingClientRect().width;
    word.current.style.fontStretch = "";
    if (width > box.clientWidth) box.style.fontSize = `${(6 * box.clientWidth) / width}rem`;
  };

  useLayoutEffect(fit, [text]);
  useEffect(() => {
    void document.fonts.ready.then(fit);
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  return (
    <p
      ref={line}
      aria-hidden
      // The vw size only covers the moment before the script measures.
      className="title-type title-in w-full overflow-hidden whitespace-pre py-2 text-[clamp(2rem,11vw,6rem)] uppercase"
    >
      <span ref={word}>
        {[...text].map((letter, i) => (
          // Keyed by position and letter, so only what is newly typed rises in.
          <span key={`${i}${letter}`} className="title-letter" style={stagger ? { animationDelay: `${i * 45}ms` } : undefined}>
            {letter}
          </span>
        ))}
      </span>
    </p>
  );
}

/** Title card and the first scene. They share the typed name, so the sample below becomes "yours". */
export function Opening() {
  const [typed, setTyped] = useState("");
  const name = typed.trim() || SAMPLE_NAME;

  return (
    <>
      <div className="on-dark bg-cobalt">
        <SiteHeader dark />
        <section className="mx-auto flex max-w-6xl flex-col px-4 pb-24 pt-16 lg:pt-20">
          <h1 className="title-in-late text-scene font-semibold leading-tight">Turn your resume into a website.</h1>
          <TitleName text={typed.trim() || "Your name"} stagger={!typed.trim()} />
          <form action="/signup" className="title-in-late mt-3 flex flex-col gap-3 sm:flex-row">
            <label className="sr-only" htmlFor="title-name">
              Type your name
            </label>
            <input
              id="title-name"
              name="name"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              maxLength={60}
              autoComplete="name"
              placeholder="Type your name"
              className="h-12 w-full rounded-control border border-white/60 bg-transparent px-4 text-base text-white placeholder:text-white/80 hover:border-white focus-visible:border-white sm:max-w-sm"
            />
            {!isStaticPreview && (
              <Magnetic>
                <Button type="submit" size="lg" variant="light">
                  Make my site
                </Button>
              </Magnetic>
            )}
            <Button asChild size="lg" variant="outline">
              <Link href="/templates">See all templates</Link>
            </Button>
          </form>
        </section>
      </div>
      <HeroDemo name={name} />
    </>
  );
}

/** The product in miniature: pick an instruction and watch only that element change. */
function HeroDemo({ name }: { name: string }) {
  const [applied, setApplied] = useState<number[]>([]);
  const [active, setActive] = useState(0);
  const reduced = useReducedMotion();

  const doc = useMemo(() => {
    const base = samplePortfolio("minimal");
    base.profile.name = name;
    base.theme.motion = "none"; // The demo redraws on every click; an entrance would replay each time.
    base.sections = base.sections.filter((s) => ["hero", "projects"].includes(s.id));
    return applied.reduce((d, i) => applyOperations(d, DEMOS[i].ops), base);
  }, [applied, name]);

  const demo = DEMOS[active];
  const frame = useRef<HTMLDivElement>(null);

  // Bring the edited element into view inside the frame, without scrolling the page.
  useEffect(() => {
    const box = frame.current;
    const element = box?.querySelector(`[data-ai-id="${demo.target}"]`);
    if (!box || !element) return;
    box.scrollTop = element.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop - 24;
  }, [demo.target, applied]);

  return (
    <section className="on-dark bg-night">
      {/* The frame starts inside the title card, so the first screen already shows a real page. */}
      <div className="mx-auto grid max-w-6xl gap-10 px-4 pb-24 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <TiltIn className="relative -mt-12 min-w-0">
        <div className="overflow-hidden rounded-panel bg-surface text-ink shadow-[0_40px_80px_-40px_rgb(0_0_0/0.8)]">
          <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-2 text-sm">
            <span>
              Selected: <strong>{demo.label}</strong>
            </span>
            <span className="text-muted">Sample content</span>
          </div>
          <div ref={frame} className="h-[30rem] overflow-y-auto" data-demo-target={demo.target}>
            <style>{`[data-demo-target="${demo.target}"] [data-ai-id="${demo.target}"]{outline:2px solid var(--color-cobalt);outline-offset:-2px}`}</style>
            <motion.div
              key={applied.join()}
              initial={reduced || !applied.length ? false : { opacity: 0.4 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.35 }}
              inert
            >
              <PortfolioView doc={doc} editable still />
            </motion.div>
          </div>
        </div>
        </TiltIn>
        <div className="lg:pt-10">
          <h2 className="title-type text-title">Point. Say it. Done.</h2>
          <p className="mt-3 text-night-muted">Pick a sentence. Only the part you pointed at changes, and you decide whether to keep it.</p>
          <div className="mt-6 flex flex-col gap-2" role="group" aria-label="Try an instruction on the sample">
            {DEMOS.map((d, i) => (
              <button
                key={d.instruction}
                type="button"
                aria-pressed={applied.includes(i)}
                onClick={() => {
                  setActive(i);
                  setApplied((a) => (a.includes(i) ? a.filter((x) => x !== i) : [...a, i]));
                }}
                className={cn(
                  "rounded-control border px-4 py-3 text-left text-sm font-medium transition-colors",
                  applied.includes(i) ? "border-highlight bg-highlight text-ink" : "border-white/35 hover:border-white",
                )}
              >
                {d.instruction}
              </button>
            ))}
          </div>
          <p className="mt-3 text-sm text-night-muted">Highlighted means applied. Select it again to undo.</p>
        </div>
      </div>
    </section>
  );
}

/** Every template, rendered live, drifting past in two rows. */
export function TemplateWall() {
  const wall = useRef<HTMLDivElement>(null);
  // Thirty template renders are not worth paying for until the wall is nearly on screen.
  const near = useInView(wall, { once: true, margin: "500px" });
  const half = Math.ceil(TEMPLATE_IDS.length / 2);

  const row = (ids: readonly TemplateId[], reverse?: boolean) => (
    <Marquee reverse={reverse} pauseOnHover repeat={2} className="p-0 [--duration:90s]">
      {ids.map((id) => (
        // The link lies over the preview instead of around it: templates contain links of their own.
        <div key={id} className="group/tile relative w-[22rem] shrink-0">
          <ScaledPreview doc={samplePortfolio(id)} height={230} label={TEMPLATES[id].name} className="rounded-panel border border-line-strong bg-surface" />
          <span className="mt-2 block text-sm font-semibold group-hover/tile:text-cobalt">{TEMPLATES[id].name}</span>
          <Link href={`/templates/${id}`} tabIndex={-1} className="absolute inset-0" />
        </div>
      ))}
    </Marquee>
  );

  return (
    <div ref={wall}>
      {/* The moving rows are for the eyes; the list underneath is the same choice for keyboard and screen reader. */}
      <div aria-hidden className="overflow-hidden py-10">
        <TiltIn>
          <div className="min-h-[33rem] -rotate-2 space-y-6 motion-reduce:rotate-0">
            {near && (
              <>
                {row(TEMPLATE_IDS.slice(0, half))}
                {row(TEMPLATE_IDS.slice(half), true)}
              </>
            )}
          </div>
        </TiltIn>
      </div>
      <ul className="mx-auto mt-8 flex max-w-6xl flex-wrap gap-x-5 px-4 text-sm">
        {TEMPLATE_IDS.map((id) => (
          <li key={id}>
            <Link href={`/templates/${id}`} className="inline-block py-1.5 underline decoration-line-strong underline-offset-4 hover:decoration-cobalt hover:text-cobalt">
              {TEMPLATES[id].name}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
