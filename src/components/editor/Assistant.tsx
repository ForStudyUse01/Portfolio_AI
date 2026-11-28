"use client";

import { motion } from "framer-motion";
import { Sparkles, X } from "lucide-react";
import { useState } from "react";
import { Button, Select, Textarea } from "@/components/ui";
import { cn } from "@/lib/cn";
import type { ChangeOperation } from "@/lib/portfolio/changes";
import { describeElement, listElements } from "@/lib/portfolio/elements";
import type { History } from "@/lib/portfolio/history";
import type { PortfolioDoc } from "@/lib/portfolio/schema";
import type { Proposal, Revision } from "./backend";

export function describeOperation(doc: PortfolioDoc, op: ChangeOperation): string {
  const name = (id: string) => describeElement(doc, id)?.label ?? id;
  switch (op.op) {
    case "set_text":
      return `Rewrite ${name(op.target)}`;
    case "set_style":
      return `Style ${name(op.target)}: ${Object.entries(op.style).map(([k, v]) => `${k} ${v}`).join(", ")}`;
    case "reset_style":
      return `Reset styling of ${name(op.target)}`;
    case "set_theme":
      return `Theme: ${Object.entries(op.theme).map(([k, v]) => `${k} ${v}`).join(", ")}`;
    case "set_template":
      return `Switch template to ${op.templateId}`;
    case "reorder_sections":
      return "Reorder sections";
    case "reorder_projects":
      return "Reorder projects";
    case "set_section_visibility":
      return `${op.visible ? "Show" : "Hide"} ${name(op.sectionId)}`;
  }
}

const SUGGESTIONS = {
  element: ["Make this smaller and more elegant", "Rewrite in a more professional tone", "Add a subtle animation"],
  page: ["Make my entire portfolio more minimal", "Make it suit software engineering recruiters", "Reorganise my projects"],
  group: ["Change the layout to two columns", "Give this a warm neutral background", "Make this more modern"],
};

export function Assistant({
  doc,
  selected,
  onSelect,
  proposal,
  showing,
  onShowing,
  onAsk,
  onApply,
  onDiscard,
  busy,
  error,
  history,
  onRestore,
  loadRevisions,
  onRestoreRevision,
  aiNote,
  inputRef,
  initialInstruction,
}: {
  doc: PortfolioDoc;
  selected: string | null;
  onSelect: (id: string | null) => void;
  proposal: Proposal | null;
  showing: "before" | "after";
  onShowing: (v: "before" | "after") => void;
  onAsk: (instruction: string) => void;
  onApply: () => void;
  onDiscard: () => void;
  busy: boolean;
  error: string | null;
  history: History;
  onRestore: (index: number) => void;
  loadRevisions: () => Promise<Revision[]>;
  onRestoreRevision: (revision: Revision) => void;
  aiNote: string | null;
  inputRef: React.RefObject<HTMLTextAreaElement | null>;
  initialInstruction?: string;
}) {
  const [instruction, setInstruction] = useState(initialInstruction ?? "");
  const [revisions, setRevisions] = useState<Revision[] | null>(null);
  const [revisionError, setRevisionError] = useState<string | null>(null);
  const info = selected ? describeElement(doc, selected) : null;
  const group = !info || info.type === "page" ? "page" : info.type === "section" || info.type === "card" ? "group" : "element";

  const send = () => {
    if (instruction.trim().length > 1 && !busy && aiNote !== "unavailable") onAsk(instruction.trim());
  };

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-line p-3">
        <h2 className="font-display text-base font-semibold">AI assistant</h2>
        {aiNote && aiNote !== "unavailable" && <p className="mt-1 rounded-control bg-highlight/50 px-2 py-1 text-xs">{aiNote}</p>}
        <div className="mt-2 flex items-center gap-2 rounded-control border border-line px-2 py-1.5 text-sm">
          <span className="text-muted">Selected</span>
          <strong className="min-w-0 flex-1 truncate" aria-live="polite">{info ? info.label : "Nothing, so changes may affect the whole page"}</strong>
          {info && (
            <button type="button" aria-label="Clear selection" onClick={() => onSelect(null)}>
              <X className="size-4" />
            </button>
          )}
        </div>
        <Select aria-label="Choose an element" className="mt-2 h-8 text-xs" value={selected ?? ""} onChange={(e) => onSelect(e.target.value || null)}>
          <option value="">Choose from a list…</option>
          {listElements(doc).map((e) => (
            <option key={e.id} value={e.id}>
              {e.label}
            </option>
          ))}
        </Select>
      </div>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-3">
        {error && (
          <p role="alert" className="rounded-control bg-danger-wash px-3 py-2 text-sm text-danger">
            {error}
          </p>
        )}
        {busy && <p role="status" className="text-sm text-muted">Working on your change…</p>}

        {proposal && (
          <motion.section initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="rounded-panel border border-ink p-3" aria-label="Proposed change">
            <p className="inline-flex items-center gap-1.5 rounded bg-highlight px-1.5 py-0.5 text-xs font-semibold">
              <Sparkles className="size-3" /> AI change, not applied yet
            </p>
            <p className="mt-2 text-sm">{proposal.summary}</p>
            {proposal.operations.length > 0 && (
              <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-muted">
                {proposal.operations.slice(0, 12).map((op, i) => (
                  <li key={i}>{describeOperation(doc, op)}</li>
                ))}
              </ul>
            )}
            {proposal.warnings.map((w) => (
              <p key={w} className="mt-2 rounded-control bg-highlight/40 px-2 py-1 text-sm">{w}</p>
            ))}
            {proposal.rejected.length > 0 && (
              <p className="mt-2 text-sm text-muted">Left out: {[...new Set(proposal.rejected)].join(" ")}</p>
            )}
            {proposal.operations.length > 0 && (
              <div className="mt-3 inline-flex rounded-control border border-line p-0.5 text-sm" role="group" aria-label="Compare">
                {(["before", "after"] as const).map((v) => (
                  <button
                    key={v}
                    type="button"
                    aria-pressed={showing === v}
                    onClick={() => onShowing(v)}
                    className={cn("rounded px-3 py-1", showing === v && "bg-ink text-white")}
                  >
                    {v === "before" ? "Before" : "After"}
                  </button>
                ))}
              </div>
            )}
            <div className="mt-3 flex gap-2">
              <Button size="sm" onClick={onApply} disabled={!proposal.operations.length}>
                Apply
              </Button>
              <Button size="sm" variant="secondary" onClick={onDiscard}>
                Discard
              </Button>
            </div>
          </motion.section>
        )}

        <details>
          <summary className="cursor-pointer text-sm font-semibold">This session ({history.steps.length - 1})</summary>
          <ol className="mt-2 space-y-1">
            {history.steps.map((step, i) => (
              <li key={`${step.at}-${i}`} className="flex items-center gap-2 text-sm">
                <span className={cn("min-w-0 flex-1 truncate", i > history.index && "text-muted line-through")}>
                  {step.ai && <span className="mr-1 rounded bg-highlight px-1 text-xs font-semibold">AI</span>}
                  {step.label}
                </span>
                {i === history.index ? (
                  <span className="text-muted">Current</span>
                ) : (
                  <button type="button" className="underline" onClick={() => onRestore(i)}>
                    Restore
                  </button>
                )}
              </li>
            ))}
          </ol>
        </details>

        <details
          onToggle={async (e) => {
            if (!(e.target as HTMLDetailsElement).open) return;
            try {
              setRevisionError(null);
              setRevisions(await loadRevisions());
            } catch (cause) {
              setRevisionError(cause instanceof Error ? cause.message : "Could not load versions.");
            }
          }}
        >
          <summary className="cursor-pointer text-sm font-semibold">Saved versions</summary>
          {revisionError && <p className="mt-2 text-sm text-danger">{revisionError}</p>}
          {revisions?.length === 0 && <p className="mt-2 text-sm text-muted">Versions appear here each time you save or publish.</p>}
          <ul className="mt-2 space-y-1">
            {revisions?.map((r) => (
              <li key={r.id} className="flex items-center gap-2 text-sm">
                <span className="min-w-0 flex-1 truncate">
                  {r.label}
                  <span className="block text-xs text-muted">{new Date(r.created_at).toLocaleString()}</span>
                </span>
                <button type="button" className="underline" onClick={() => onRestoreRevision(r)}>
                  Restore
                </button>
              </li>
            ))}
          </ul>
        </details>
      </div>

      <form
        className="border-t border-line p-3"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        {aiNote === "unavailable" ? (
          <p className="text-sm text-muted">No AI model is connected, so the assistant is off. Manual editing still works. Set MODEL_PROVIDER to turn it on.</p>
        ) : (
          <>
            <div className="mb-2 flex flex-wrap gap-1.5">
              {SUGGESTIONS[group].map((s) => (
                <button key={s} type="button" onClick={() => setInstruction(s)} className="rounded-full border border-line px-2.5 py-1 text-xs hover:border-ink">
                  {s}
                </button>
              ))}
            </div>
            <Textarea
              ref={inputRef}
              aria-label="Tell the assistant what to change"
              placeholder={info ? `What should change about ${info.label.toLowerCase()}?` : "What should change?"}
              value={instruction}
              maxLength={1000}
              className="min-h-20"
              onChange={(e) => setInstruction(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send();
                }
              }}
            />
            <Button type="submit" className="mt-2 w-full" loading={busy} disabled={instruction.trim().length < 2}>
              Propose change
            </Button>
          </>
        )}
      </form>
    </div>
  );
}
