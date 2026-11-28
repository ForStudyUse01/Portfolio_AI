import { z } from "zod";
import { describeElement, isWithin, setElementText } from "./elements";
import { ElementStyle, PortfolioDoc, TemplateId, Theme } from "./schema";

/**
 * The only language the AI can use to modify a portfolio. Anything that does not
 * parse against this schema, or that reaches outside the selected element, is
 * rejected before it touches the draft.
 */
export const ChangeOperation = z.discriminatedUnion("op", [
  z.object({ op: z.literal("set_text"), target: z.string().max(120), value: z.string().max(4000) }).strict(),
  z.object({ op: z.literal("set_style"), target: z.string().max(120), style: ElementStyle }).strict(),
  z.object({ op: z.literal("reset_style"), target: z.string().max(120) }).strict(),
  z.object({ op: z.literal("set_theme"), theme: Theme.partial() }).strict(),
  z.object({ op: z.literal("set_template"), templateId: TemplateId }).strict(),
  z.object({ op: z.literal("reorder_sections"), order: z.array(z.string().max(64)).max(30) }).strict(),
  z.object({ op: z.literal("reorder_projects"), order: z.array(z.string().max(64)).max(40) }).strict(),
  z.object({ op: z.literal("set_section_visibility"), sectionId: z.string().max(64), visible: z.boolean() }).strict(),
]);
export type ChangeOperation = z.infer<typeof ChangeOperation>;

export const ChangeRequest = z
  .object({
    summary: z.string().min(1).max(400),
    operations: z.array(ChangeOperation).max(60),
  })
  .strict();
export type ChangeRequest = z.infer<typeof ChangeRequest>;

export interface Rejection {
  operation: ChangeOperation;
  reason: string;
}

export interface CheckedChange {
  allowed: ChangeOperation[];
  rejected: Rejection[];
  /** True when the change restyles or restructures the whole page and needs confirmation. */
  broad: boolean;
  /** Plain-language cautions, e.g. a rewrite that introduced new figures. */
  warnings: string[];
}

const GLOBAL_OPS = new Set(["set_theme", "set_template", "reorder_sections"]);

function scopeProblem(doc: PortfolioDoc, op: ChangeOperation, selected: string | null): string | null {
  const global = selected === null || selected === "page";

  if (GLOBAL_OPS.has(op.op)) {
    return global ? null : "This changes the whole site, but only one element is selected.";
  }
  if (op.op === "reorder_projects") {
    return global || selected === "projects" ? null : "Reordering projects is outside the selected element.";
  }
  if (op.op === "set_section_visibility") {
    if (!doc.sections.some((s) => s.id === op.sectionId)) return "That section does not exist.";
    return global || selected === op.sectionId ? null : "That section is outside the selected element.";
  }
  // Element operations.
  if (!("target" in op)) return "Unknown operation.";
  const info = describeElement(doc, op.target);
  if (!info) return "That element does not exist.";
  if (op.op === "set_text" && info.text === null) return `${info.label} has no editable text.`;
  if (!global && !isWithin(doc, op.target, selected)) return `${info.label} is outside the selected element.`;
  return null;
}

function newFigures(before: string, after: string, corpus: string): string[] {
  const figures = after.match(/\d[\d,.]*\s?(%|\+|x\b|k\b|m\b)?/gi) ?? [];
  const known = `${before}\n${corpus}`.replace(/\s+/g, "");
  return [...new Set(figures.map((f) => f.replace(/\s+/g, "").replace(/[.,]$/, "")))].filter((f) => !known.includes(f));
}

export function checkChange(doc: PortfolioDoc, change: ChangeRequest, selected: string | null): CheckedChange {
  const allowed: ChangeOperation[] = [];
  const rejected: Rejection[] = [];
  const warnings: string[] = [];
  const corpus = JSON.stringify({ ...doc, styles: undefined, theme: undefined });

  for (const op of change.operations) {
    const problem = scopeProblem(doc, op, selected);
    if (problem) {
      rejected.push({ operation: op, reason: problem });
      continue;
    }
    if (op.op === "set_text") {
      const before = describeElement(doc, op.target)!.text ?? "";
      const added = newFigures(before, op.value, corpus);
      if (added.length) {
        warnings.push(
          `The new text mentions ${added.join(", ")}, which is not in your portfolio. Check it is true before applying.`,
        );
      }
    }
    allowed.push(op);
  }

  const styledTargets = new Set(allowed.filter((o) => "target" in o).map((o) => (o as { target: string }).target));
  const broad = allowed.some((o) => GLOBAL_OPS.has(o.op)) || styledTargets.size > 4 || styledTargets.has("page");

  return { allowed, rejected, broad, warnings };
}

function reorder<T extends { id: string }>(list: T[], order: string[]): T[] {
  const byId = new Map(list.map((item) => [item.id, item]));
  const picked: T[] = [];
  for (const id of order) {
    const item = byId.get(id);
    if (item) {
      picked.push(item);
      byId.delete(id);
    }
  }
  // Items the request forgot keep their relative order; nothing is ever dropped.
  return [...picked, ...list.filter((item) => byId.has(item.id))];
}

/** Pure. Pass only operations that came out of `checkChange().allowed`. */
export function applyOperations(doc: PortfolioDoc, operations: ChangeOperation[]): PortfolioDoc {
  let next = doc;
  for (const op of operations) {
    switch (op.op) {
      case "set_text":
        next = setElementText(next, op.target, op.value) ?? next;
        break;
      case "set_style":
        next = { ...next, styles: { ...next.styles, [op.target]: { ...next.styles[op.target], ...op.style } } };
        break;
      case "reset_style": {
        const styles = { ...next.styles };
        delete styles[op.target];
        next = { ...next, styles };
        break;
      }
      case "set_theme":
        next = { ...next, theme: { ...next.theme, ...op.theme } };
        break;
      case "set_template":
        next = { ...next, templateId: op.templateId };
        break;
      case "reorder_sections":
        next = { ...next, sections: reorder(next.sections, op.order) };
        break;
      case "reorder_projects":
        next = { ...next, projects: reorder(next.projects, op.order) };
        break;
      case "set_section_visibility":
        next = {
          ...next,
          sections: next.sections.map((s) => (s.id === op.sectionId ? { ...s, visible: op.visible } : s)),
        };
        break;
    }
  }
  // Final gate: a change can never leave the draft in an invalid state.
  const parsed = PortfolioDoc.safeParse(next);
  return parsed.success ? parsed.data : doc;
}
