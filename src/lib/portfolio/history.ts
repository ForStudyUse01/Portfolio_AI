import type { PortfolioDoc } from "./schema";

export interface Step {
  doc: PortfolioDoc;
  label: string;
  /** Marks a change that came from the AI assistant. */
  ai: boolean;
  /** Consecutive edits with the same key (typing in one field) collapse into one step. */
  mergeKey?: string;
  at: number;
}

export interface History {
  steps: Step[];
  index: number;
}

const LIMIT = 100;
const MERGE_WINDOW_MS = 1200;

export function createHistory(doc: PortfolioDoc, label = "Opened"): History {
  return { steps: [{ doc, label, ai: false, at: Date.now() }], index: 0 };
}

export function current(history: History): PortfolioDoc {
  return history.steps[history.index].doc;
}

export function push(
  history: History,
  doc: PortfolioDoc,
  label: string,
  options: { ai?: boolean; mergeKey?: string; now?: number } = {},
): History {
  const now = options.now ?? Date.now();
  const base = history.steps.slice(0, history.index + 1);
  const last = base[base.length - 1];
  const step: Step = { doc, label, ai: options.ai ?? false, mergeKey: options.mergeKey, at: now };
  const merge = base.length > 1 && options.mergeKey && last.mergeKey === options.mergeKey && now - last.at < MERGE_WINDOW_MS;
  const steps = merge ? [...base.slice(0, -1), step] : [...base, step].slice(-LIMIT);
  return { steps, index: steps.length - 1 };
}

export const canUndo = (h: History) => h.index > 0;
export const canRedo = (h: History) => h.index < h.steps.length - 1;
export const undo = (h: History): History => (canUndo(h) ? { ...h, index: h.index - 1 } : h);
export const redo = (h: History): History => (canRedo(h) ? { ...h, index: h.index + 1 } : h);

/** Restoring is itself a new step, so it can be undone too. */
export function restore(history: History, index: number): History {
  const step = history.steps[index];
  if (!step || index === history.index) return history;
  return push(history, step.doc, `Restored: ${step.label}`);
}
