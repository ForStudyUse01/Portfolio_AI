"use client";

import { Monitor, MousePointerClick, Redo2, Smartphone, Tablet, Undo2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { PublishDialog } from "@/components/PublishDialog";
import { Button, Dialog } from "@/components/ui";
import { message } from "@/lib/client";
import { cn } from "@/lib/cn";
import { applyOperations } from "@/lib/portfolio/changes";
import { describeElement } from "@/lib/portfolio/elements";
import { canRedo, canUndo, createHistory, current, push, redo, restore, undo } from "@/lib/portfolio/history";
import { suggestSlug } from "@/lib/portfolio/publish";
import { PortfolioDoc } from "@/lib/portfolio/schema";
import { apiBackend, playgroundBackend, type EditorBackend, type Proposal, type PublishInfo } from "./backend";
import { Assistant } from "./Assistant";
import { ContentPanel, SectionsPanel } from "./Panels";
import { Preview, type Device } from "./Preview";
import { ComponentSettings, ThemeControls, type Commit } from "./StylePanel";

type LeftTab = "sections" | "content" | "style";
type Pane = "edit" | "preview" | "assistant";

export interface EditorProps {
  initialDoc: PortfolioDoc;
  initialVersion: number;
  published: PublishInfo | null;
  appUrl: string;
  /** "unavailable", a mock warning, or null when a real model is connected. */
  aiNote: string | null;
  confirmBroad: boolean;
  initialInstruction?: string;
  /** Open straight on an editing tab, for "Edit details" links. */
  initialTab?: LeftTab;
  playground?: boolean;
}

const DEVICES = [
  ["desktop", Monitor, "Desktop width"],
  ["tablet", Tablet, "Tablet width"],
  ["mobile", Smartphone, "Phone width"],
] as const;

export function Editor(props: EditorProps) {
  const backend: EditorBackend = props.playground ? playgroundBackend : apiBackend;
  const [history, setHistory] = useState(() => createHistory(props.initialDoc));
  const doc = current(history);
  const [saved, setSaved] = useState({ doc: props.initialDoc, version: props.initialVersion });
  const [saving, setSaving] = useState(false);
  const [published, setPublished] = useState(props.published);
  const [publishing, setPublishing] = useState(false);
  const [selectMode, setSelectMode] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);
  const [device, setDevice] = useState<Device>("desktop");
  const [tab, setTab] = useState<LeftTab>(props.initialTab ?? "sections");
  const [pane, setPane] = useState<Pane>(props.initialTab ? "edit" : "preview");
  const [proposal, setProposal] = useState<(Proposal & { instruction: string; target: string | null }) | null>(null);
  const [showing, setShowing] = useState<"before" | "after">("after");
  const [busy, setBusy] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const askInput = useRef<HTMLTextAreaElement>(null);

  const dirty = doc !== saved.doc;
  // A selection can vanish (undo, delete); treat it as nothing selected.
  const activeSelection = selected && describeElement(doc, selected) ? selected : null;

  const commit: Commit = useCallback((next, label, mergeKey) => {
    const parsed = PortfolioDoc.safeParse(next);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      toast.error(`That change is not valid (${issue.path.join(".")}: ${issue.message}).`);
      return;
    }
    setHistory((h) => push(h, next, label, { mergeKey }));
  }, []);

  const previewDoc = useMemo(
    () => (proposal && showing === "after" ? applyOperations(doc, proposal.operations) : doc),
    [doc, proposal, showing],
  );
  const changed = useMemo(() => {
    const ids = new Set<string>();
    if (!proposal || showing === "before") return ids;
    for (const op of proposal.operations) {
      if ("target" in op) ids.add(op.target);
      else if (op.op === "set_section_visibility") ids.add(op.sectionId);
      else ids.add("page");
    }
    return ids;
  }, [proposal, showing]);

  const save = useCallback(async (): Promise<boolean> => {
    const snapshot = doc;
    setSaving(true);
    try {
      const last = history.steps[history.index];
      const { version } = await backend.save(snapshot, saved.version, last.label === "Opened" ? "Saved draft" : `Saved: ${last.label}`);
      setSaved({ doc: snapshot, version });
      toast.success(props.playground ? "Saved in this tab only (playground)" : "Draft saved");
      return true;
    } catch (error) {
      toast.error(message(error));
      return false;
    } finally {
      setSaving(false);
    }
  }, [backend, doc, history, saved.version, props.playground]);

  const ask = async (instruction: string, fromFacts = false) => {
    setBusy(true);
    setAiError(null);
    try {
      const target = fromFacts ? null : activeSelection;
      const result = fromFacts ? await backend.draftCopy(doc) : await backend.propose(instruction, target, doc);
      setProposal({ ...result, instruction, target });
      setShowing("after");
      setPane("preview");
      if (window.matchMedia("(max-width: 1023px)").matches) setPane("assistant");
    } catch (error) {
      setAiError(message(error));
    } finally {
      setBusy(false);
    }
  };

  const resolve = (status: "applied" | "discarded") => {
    if (proposal?.id) backend.resolve(proposal.id, status).catch(() => toast.error("The change history could not be updated."));
  };

  const apply = (confirmed = false) => {
    if (!proposal) return;
    if (proposal.broad && props.confirmBroad && !confirmed) return setConfirming(true);
    setConfirming(false);
    const next = applyOperations(doc, proposal.operations);
    if (next === doc) {
      toast.error("That change could not be applied.");
      return;
    }
    setHistory((h) => push(h, next, proposal.instruction.slice(0, 80), { ai: true }));
    resolve("applied");
    setProposal(null);
    toast.success("Change applied to your draft");
  };

  const discard = () => {
    resolve("discarded");
    setProposal(null);
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const typing = (event.target as HTMLElement).closest("input, textarea, select, [contenteditable]");
      const mod = event.ctrlKey || event.metaKey;
      if (mod && event.key.toLowerCase() === "s") {
        event.preventDefault();
        void save();
      } else if (typing) return;
      else if (mod && event.key.toLowerCase() === "z") {
        event.preventDefault();
        setHistory(event.shiftKey ? redo : undo);
      } else if (mod && event.key.toLowerCase() === "y") {
        event.preventDefault();
        setHistory(redo);
      } else if (event.key === "Escape") setSelected(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [save]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex flex-wrap items-center gap-2 border-b border-line bg-surface px-3 py-2">
        <Button
          size="sm"
          variant={selectMode ? "primary" : "secondary"}
          aria-pressed={selectMode}
          onClick={() => {
            setSelectMode((v) => !v);
            if (selectMode) setSelected(null);
          }}
        >
          <MousePointerClick /> Select to Edit
        </Button>
        <div className="hidden items-center md:flex" role="group" aria-label="Preview size">
          {DEVICES.map(([id, Icon, label]) => (
            <Button key={id} variant="ghost" size="icon" aria-label={label} aria-pressed={device === id} onClick={() => setDevice(id)} className={cn(device === id && "bg-sunken")}>
              <Icon />
            </Button>
          ))}
        </div>
        <Button variant="ghost" size="icon" aria-label="Undo" title="Undo (Ctrl+Z)" disabled={!canUndo(history)} onClick={() => setHistory(undo)}>
          <Undo2 />
        </Button>
        <Button variant="ghost" size="icon" aria-label="Redo" title="Redo (Ctrl+Shift+Z)" disabled={!canRedo(history)} onClick={() => setHistory(redo)}>
          <Redo2 />
        </Button>
        <span className="ml-auto text-sm text-muted" role="status">
          {props.playground ? "Playground: nothing is stored" : dirty ? "Unsaved changes" : "Saved"}
        </span>
        <Button variant="secondary" size="sm" onClick={() => void save()} loading={saving} disabled={!dirty}>
          Save draft
        </Button>
        <Button
          size="sm"
          disabled={props.playground}
          onClick={async () => {
            if (dirty && !(await save())) return;
            setPublishing(true);
          }}
        >
          Publish
        </Button>
      </div>

      <div className="grid grid-cols-3 border-b border-line lg:hidden" role="tablist" aria-label="Editor panels">
        {(["edit", "preview", "assistant"] as const).map((p) => (
          <button key={p} role="tab" type="button" aria-selected={pane === p} onClick={() => setPane(p)} className={cn("py-2 text-sm capitalize", pane === p ? "border-b-2 border-cobalt font-semibold" : "text-muted")}>
            {p}
          </button>
        ))}
      </div>

      <div className="grid min-h-0 flex-1 lg:grid-cols-[18rem_minmax(0,1fr)_20rem]">
        <aside className={cn("min-h-0 flex-col border-r border-line bg-surface lg:flex", pane === "edit" ? "flex" : "hidden")} aria-label="Editing tools">
          <div className="flex border-b border-line px-2" role="tablist">
            {(["sections", "content", "style"] as const).map((t) => (
              <button key={t} role="tab" type="button" aria-selected={tab === t} onClick={() => setTab(t)} className={cn("px-3 py-2 text-sm capitalize", tab === t ? "border-b-2 border-ink font-semibold" : "text-muted")}>
                {t === "style" ? "Appearance" : t}
              </button>
            ))}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-3">
            {tab === "sections" && <SectionsPanel doc={doc} commit={commit} selected={activeSelection} onSelect={setSelected} />}
            {tab === "content" && (
              <>
                <ContentPanel doc={doc} commit={commit} backend={backend} />
                {!props.playground && props.aiNote !== "unavailable" && (!doc.profile.intro || !doc.profile.about) && (
                  <Button variant="secondary" size="sm" className="mt-3" disabled={busy} onClick={() => void ask("Draft missing introduction copy", true)}>
                    Draft missing text with AI
                  </Button>
                )}
              </>
            )}
            {tab === "style" && (
              <div className="space-y-6">
                {activeSelection && activeSelection !== "page" && (
                  <div className="border-b border-line pb-6">
                    <ComponentSettings doc={doc} selected={activeSelection} commit={commit} />
                  </div>
                )}
                <ThemeControls doc={doc} commit={commit} />
              </div>
            )}
          </div>
        </aside>

        <div className={cn("min-h-0 lg:block", pane === "preview" ? "block" : "hidden")}>
          <Preview
            doc={previewDoc}
            device={device}
            selectMode={selectMode}
            selected={activeSelection}
            changed={changed}
            onSelect={setSelected}
            onEditText={() => {
              setTab("style");
              setPane("edit");
              setTimeout(() => document.getElementById("element-text")?.focus(), 50);
            }}
            onAskAi={() => {
              setPane("assistant");
              setTimeout(() => askInput.current?.focus(), 50);
            }}
          />
        </div>

        <aside className={cn("min-h-0 border-l border-line bg-surface lg:block", pane === "assistant" ? "block" : "hidden")} aria-label="AI assistant">
          <Assistant
            doc={doc}
            selected={activeSelection}
            onSelect={setSelected}
            proposal={proposal}
            showing={showing}
            onShowing={setShowing}
            onAsk={(i) => void ask(i)}
            onApply={() => apply()}
            onDiscard={discard}
            busy={busy}
            error={aiError}
            history={history}
            onRestore={(i) => setHistory((h) => restore(h, i))}
            loadRevisions={backend.revisions}
            onRestoreRevision={(r) => {
              const parsed = PortfolioDoc.safeParse(r.doc);
              if (!parsed.success) return void toast.error("That version can no longer be read.");
              commit(parsed.data, `Restored version: ${r.label}`);
              toast.success("Restored into your draft. Save to keep it.");
            }}
            aiNote={props.aiNote}
            inputRef={askInput}
            initialInstruction={props.initialInstruction}
          />
        </aside>
      </div>

      <Dialog open={confirming} onOpenChange={setConfirming} title="Apply a large change?" description="This affects the look or structure of your whole portfolio. You can undo it afterwards.">
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setConfirming(false)}>
            Keep reviewing
          </Button>
          <Button onClick={() => apply(true)}>Apply change</Button>
        </div>
      </Dialog>

      {publishing && (
        <PublishDialog
          open={publishing}
          onOpenChange={setPublishing}
          appUrl={props.appUrl}
          published={published}
          suggestedSlug={suggestSlug(doc.profile.name)}
          onPublish={async (slug) => setPublished(await backend.publish(slug))}
          onVisibility={async (isPublic) => setPublished(await backend.setVisibility(isPublic))}
        />
      )}
    </div>
  );
}
