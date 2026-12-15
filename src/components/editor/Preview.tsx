"use client";

import { CornerLeftUp, MessageSquareText, Type, X } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { PortfolioView } from "@/components/portfolio/PortfolioView";
import { describeElement } from "@/lib/portfolio/elements";
import type { PortfolioDoc } from "@/lib/portfolio/schema";

export type Device = "desktop" | "tablet" | "mobile";
const WIDTHS: Record<Device, string> = { desktop: "100%", tablet: "768px", mobile: "390px" };

interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}

export function Preview({
  doc,
  device,
  selectMode,
  selected,
  changed,
  onSelect,
  onEditText,
  onAskAi,
}: {
  doc: PortfolioDoc;
  device: Device;
  selectMode: boolean;
  selected: string | null;
  changed: ReadonlySet<string>;
  onSelect: (id: string | null) => void;
  onEditText: () => void;
  onAskAi: () => void;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<Box | null>(null);
  const info = selected ? describeElement(doc, selected) : null;

  const measure = useCallback(() => {
    const root = stage.current;
    const node =
      selected && root
        ? root.querySelector(`[data-ai-id="${CSS.escape(selected)}"]`)
        : null;
    if (!root || !node) return setBox(null);
    const a = node.getBoundingClientRect();
    const b = root.getBoundingClientRect();
    const next = { top: a.top - b.top, left: a.left - b.left, width: a.width, height: a.height };
    // Keep the old object when nothing moved. A new one re-renders the portfolio,
    // which rescans its motion, which asks for another measure, without end.
    setBox((prev) =>
      prev && prev.top === next.top && prev.left === next.left && prev.width === next.width && prev.height === next.height
        ? prev
        : next,
    );
  }, [selected]);

  useLayoutEffect(measure, [measure, doc, device]);
  useEffect(() => {
    if (!stage.current) return;
    const observer = new ResizeObserver(measure);
    observer.observe(stage.current);
    // Entry animations and web fonts can move things after the first measure.
    const late = setTimeout(measure, 800);
    const root = stage.current;
    root.addEventListener("scroll", measure, true);
    // Scroll motion moves elements after the scroll event itself.
    root.addEventListener("pf:moved", measure);
    return () => {
      observer.disconnect();
      clearTimeout(late);
      root.removeEventListener("scroll", measure, true);
      root.removeEventListener("pf:moved", measure);
    };
  }, [measure, doc]);

  // Bring a selection made from the element list into view.
  useEffect(() => {
    if (!selected || selected === "page") return;
    stage.current?.querySelector(`[data-ai-id="${CSS.escape(selected)}"]`)?.scrollIntoView({ block: "nearest" });
  }, [selected]);

  const handleClick = (event: React.MouseEvent) => {
    const target = event.target as HTMLElement;
    if (target.closest("[data-toolbar]")) return;
    // Links inside the preview must never navigate away from the editor.
    if (target.closest("a")) event.preventDefault();
    if (!selectMode) return;
    event.preventDefault();
    event.stopPropagation();
    onSelect(target.closest("[data-ai-id]")?.getAttribute("data-ai-id") ?? null);
  };

  const handles = box
    ? [
        [box.left, box.top],
        [box.left + box.width, box.top],
        [box.left, box.top + box.height],
        [box.left + box.width, box.top + box.height],
      ]
    : [];

  return (
    <div className="h-full overflow-auto bg-sunken p-3 sm:p-5">
      <div
        ref={stage}
        className="relative mx-auto bg-surface shadow-[0_20px_50px_-35px_rgb(16_27_45/0.55)]"
        style={{ width: WIDTHS[device], maxWidth: "100%" }}
        data-select-mode={selectMode}
        onClickCapture={handleClick}
      >
        <PortfolioView doc={doc} editable changed={changed} />
        {box && info && (
          <>
            <div aria-hidden className="pointer-events-none absolute z-10 border-[1.5px] border-cobalt" style={box} />
            {handles.map(([left, top], i) => (
              <span key={i} aria-hidden className="pointer-events-none absolute z-10 size-2 -translate-x-1/2 -translate-y-1/2 bg-cobalt" style={{ left, top }} />
            ))}
            <div
              data-toolbar
              role="toolbar"
              aria-label={`${info.label} actions`}
              className="absolute z-20 flex max-w-[calc(100%-0.5rem)] items-center gap-0.5 rounded-control bg-ink py-1 pl-2.5 pr-1 text-xs text-white shadow-lg"
              style={{
                top: box.top > 40 ? box.top - 38 : box.top + 6,
                left: Math.max(4, Math.min(box.left, (stage.current?.clientWidth ?? 0) - 280)),
                cursor: "default",
              }}
            >
              <span className="mr-1 truncate font-medium">{info.label}</span>
              {info.parentId && (
                <ToolbarButton label="Select parent" onClick={() => onSelect(info.parentId)}>
                  <CornerLeftUp />
                </ToolbarButton>
              )}
              {info.text !== null && (
                <ToolbarButton label="Edit text" onClick={onEditText}>
                  <Type />
                </ToolbarButton>
              )}
              <ToolbarButton label="Ask AI" onClick={onAskAi}>
                <MessageSquareText />
              </ToolbarButton>
              <ToolbarButton label="Deselect" onClick={() => onSelect(null)}>
                <X />
              </ToolbarButton>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function ToolbarButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="rounded p-1.5 hover:bg-white/15 [&_svg]:size-3.5"
      style={{ cursor: "pointer" }}
    >
      {children}
    </button>
  );
}
