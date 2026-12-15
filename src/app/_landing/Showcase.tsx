"use client";

import { motion, useReducedMotion } from "framer-motion";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { PortfolioView, TEMPLATES } from "@/components/portfolio/PortfolioView";
import { ScaledPreview } from "@/components/portfolio/ScaledPreview";
import { applyOperations, type ChangeOperation } from "@/lib/portfolio/changes";
import { samplePortfolio } from "@/lib/portfolio/sample";
import { TEMPLATE_IDS, type TemplateId } from "@/lib/portfolio/schema";
import { cn } from "@/lib/cn";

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

/** The product in miniature: pick an instruction and watch only that element change. */
export function HeroDemo() {
  const [applied, setApplied] = useState<number[]>([]);
  const [active, setActive] = useState(0);
  const reduced = useReducedMotion();

  const doc = useMemo(() => {
    const base = samplePortfolio("minimal");
    base.sections = base.sections.filter((s) => ["hero", "projects"].includes(s.id));
    return applied.reduce((d, i) => applyOperations(d, DEMOS[i].ops), base);
  }, [applied]);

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
    <div>
      <div className="overflow-hidden rounded-panel border border-line-strong bg-surface shadow-[0_30px_60px_-40px_rgb(16_27_45/0.5)]">
        <div className="flex items-center justify-between border-b border-line px-4 py-2 text-sm">
          <span>
            Selected: <strong>{demo.label}</strong>
          </span>
          <span className="text-muted">Sample portfolio</span>
        </div>
        <div ref={frame} className="h-[27rem] overflow-y-auto" data-demo-target={demo.target}>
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
      <div className="mt-3 flex flex-col gap-2" role="group" aria-label="Try an instruction on the sample">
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
              "rounded-control border px-3 py-2 text-left text-sm transition-colors",
              applied.includes(i) ? "border-ink bg-highlight" : "border-line bg-surface hover:border-ink",
            )}
          >
            {d.instruction}
          </button>
        ))}
        <p className="text-sm text-muted">Highlighted means applied. Select it again to undo.</p>
      </div>
    </div>
  );
}

export function TemplateGallery() {
  const [selected, setSelected] = useState<TemplateId>("swiss");
  return (
    <div className="grid gap-8 lg:grid-cols-[17rem_minmax(0,1fr)]">
      <div>
        <div className="flex flex-wrap gap-2 lg:max-h-[35rem] lg:flex-col lg:flex-nowrap lg:gap-0 lg:overflow-y-auto" role="tablist" aria-label="Templates">
          {TEMPLATE_IDS.map((id) => (
            <button
              key={id}
              role="tab"
              type="button"
              aria-selected={selected === id}
              onClick={() => setSelected(id)}
              className={cn(
                "shrink-0 rounded-control border px-3 py-1.5 text-left font-display font-semibold transition-colors lg:rounded-none lg:border-0 lg:border-l-2 lg:py-2 lg:pl-4",
                selected === id ? "border-cobalt text-cobalt" : "border-line hover:border-ink",
              )}
            >
              {TEMPLATES[id].name}
            </button>
          ))}
        </div>
        <Link href={`/templates#${selected}`} className="mt-4 inline-block text-sm font-semibold text-cobalt underline lg:pl-4">
          Open full previews
        </Link>
      </div>
      <div className="min-w-0">
        <ScaledPreview
          doc={samplePortfolio(selected)}
          height={560}
          label={`Preview of the ${TEMPLATES[selected].name} template with sample content`}
          className="rounded-panel border border-line-strong"
        />
        <p className="mt-3 text-sm text-muted">{TEMPLATES[selected].description}</p>
      </div>
    </div>
  );
}
