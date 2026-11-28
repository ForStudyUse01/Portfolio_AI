/**
 * DEVELOPMENT ONLY. A small rule-based stand-in so the app can be built and
 * tested without a model. Every result is labelled as coming from the mock.
 */
import type { ChangeOperation, ChangeRequest } from "@/lib/portfolio/changes";
import type { ElementStyle } from "@/lib/portfolio/schema";
import { heuristicExtract } from "@/lib/resume/heuristic";
import type { AiProviders, EditInput } from "./providers";

const COLORS: Record<string, string> = {
  "warm neutral": "#f2eadf",
  warm: "#f2eadf",
  neutral: "#eceae6",
  white: "#ffffff",
  black: "#0b0b0c",
  dark: "#14171c",
  navy: "#14213d",
  blue: "#1f4fbf",
  green: "#1d6b52",
  red: "#b3261e",
  yellow: "#ffd94a",
};

export function mockEdit({ instruction, selection, doc }: EditInput): ChangeRequest {
  const text = instruction.toLowerCase();
  const target = selection?.id && selection.id !== "page" ? selection.id : null;
  const ops: ChangeOperation[] = [];
  const done: string[] = [];
  const has = (pattern: RegExp) => pattern.test(text);

  const hex = instruction.match(/#[0-9a-f]{6}/i)?.[0];
  const named = Object.keys(COLORS).find((name) => new RegExp(`\\b${name}\\b`).test(text));
  const color = hex ?? (named ? COLORS[named] : undefined);

  if (target) {
    const style: ElementStyle = {};
    const current = doc.styles[target]?.fontScale ?? 1;
    const clamp = (n: number) => Math.round(Math.min(1.8, Math.max(0.6, n)) * 100) / 100;
    if (has(/\bsmaller\b/)) (style.fontScale = clamp(current * 0.82)), done.push("smaller type");
    if (has(/\b(larger|bigger)\b/)) (style.fontScale = clamp(current * 1.2)), done.push("larger type");
    if (has(/\belegant\b/)) Object.assign(style, { font: "serif", weight: 400, tracking: "normal" }), done.push("a lighter serif");
    if (has(/\bbold(er)?\b/)) (style.weight = 800), done.push("bolder weight");
    if (has(/\bitalic\b/)) (style.italic = true), done.push("italics");
    if (has(/\bcent(er|re)/)) (style.align = "center"), done.push("centred alignment");
    if (has(/\b(two|2)[ -]columns?\b/)) (style.columns = 2), done.push("two columns");
    if (has(/\b(three|3)[ -]columns?\b/)) (style.columns = 3), done.push("three columns");
    if (has(/\b(one|single)[ -]columns?\b/)) (style.columns = 1), done.push("one column");
    if (color && has(/background|backdrop/)) (style.background = color), done.push("a new background");
    else if (color && has(/\b(text|colou?r)\b/)) (style.textColor = color), done.push("a new text colour");
    if (has(/\banimat/)) (style.animation = "rise"), done.push("a gentle rise-in animation");
    if (has(/\bmodern\b/)) Object.assign(style, { variant: "raised", corners: "soft" }), done.push("a raised, soft-cornered style");
    if (has(/\bminimal\b/)) Object.assign(style, { variant: "minimal", animation: "none" }), done.push("a minimal style");
    if (has(/\brecruiter/)) Object.assign(style, { font: "body", animation: "none", align: "left" }), done.push("a plainer, scannable style");
    if (Object.keys(style).length) ops.push({ op: "set_style", target, style });

    const original = selection?.text;
    if (original && has(/\b(rewrite|professional|tone|concise|shorter)\b/)) {
      const cleaned = original
        .replace(/\b(really|very|super|just|basically|actually)\s+/gi, "")
        .replace(/!+/g, ".")
        .replace(/\s{2,}/g, " ")
        .replace(/(^|\.\s+)([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase())
        .trim();
      if (cleaned !== original) ops.push({ op: "set_text", target, value: cleaned }), done.push("tidied wording");
    }
    const section = doc.sections.find((s) => s.id === target);
    if (section && has(/\bhide\b/)) ops.push({ op: "set_section_visibility", sectionId: target, visible: false }), done.push("hid the section");
  } else {
    if (has(/\bminimal\b/)) {
      ops.push({ op: "set_theme", theme: { density: "airy", motion: "subtle", backdrop: "plain", scene3d: false } });
      ops.push({ op: "set_template", templateId: "minimal" });
      done.push("switched to the minimal template with more space");
    }
    if (has(/\bdark\b/)) ops.push({ op: "set_theme", theme: { background: "#121417" } }), done.push("applied a dark background");
    else if (color && has(/background/)) ops.push({ op: "set_theme", theme: { background: color } }), done.push("changed the background");
    if (has(/\brecruiter/)) {
      const order = ["hero", "intro", "skills", "projects", "experience", "education"];
      ops.push({ op: "reorder_sections", order: [...order, ...doc.sections.map((s) => s.id).filter((id) => !order.includes(id))] });
      ops.push({ op: "set_theme", theme: { motion: "none", density: "normal" } });
      done.push("moved skills and projects up and calmed the motion");
    }
    if (has(/\b(reorgani[sz]e|reorder|sort)\b.*\bprojects?\b/)) {
      const order = [...doc.projects].sort((a, b) => b.description.length - a.description.length).map((p) => p.id);
      ops.push({ op: "reorder_projects", order });
      done.push("ordered projects by how fully they are described");
    }
  }

  return {
    summary: done.length
      ? `Rule-based mock: ${done.join(", ")}.`.slice(0, 400)
      : "The development mock does not understand that instruction. Try words like smaller, elegant, two columns or minimal, or connect a model.",
    operations: ops,
  };
}

export const mockProviders: AiProviders = {
  name: "mock",
  resume: { extract: async (text) => heuristicExtract(text) },
  github: {
    summarize: async (facts) => ({
      purpose: facts.description || firstSentence(facts.readme) || "",
      highlights: facts.frameworks.slice(0, 4).map((f) => `Uses ${f}`),
    }),
  },
  content: {
    draft: async (facts) => {
      const operations: ChangeOperation[] = [];
      const skills = facts.skills.slice(0, 4).join(", ");
      if (!facts.intro && skills) operations.push({ op: "set_text", target: "intro.body", value: `I work with ${skills}.` });
      return {
        summary: operations.length
          ? "Rule-based mock: drafted an introduction from your listed skills."
          : "The development mock has nothing to add.",
        operations,
      };
    },
  },
  editing: { propose: async (input) => mockEdit(input) },
};

function firstSentence(markdown: string): string {
  const line = markdown
    .split("\n")
    .map((l) => l.trim())
    .find((l) => l.length > 30 && !/^[#!<[|`>-]/.test(l));
  return (line?.split(/(?<=\.)\s/)[0] ?? "").slice(0, 400);
}
