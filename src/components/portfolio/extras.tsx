/**
 * Small interactive parts shared by templates: section navigation, expandable
 * detail and counts taken from the portfolio itself.
 */
import type { ReactNode } from "react";
import { visibleSections, type RenderContext } from "./shared";

/** Links to each section. Plain anchors, so they work without scripts. */
export function SectionNav({ ctx, className }: { ctx: RenderContext; className: string }) {
  const sections = visibleSections(ctx).filter((s) => s.type !== "hero");
  if (sections.length < 2) return null;
  return (
    <nav className={className} aria-label="Sections" data-pf-nav>
      <ol>
        {sections.map((s) => (
          <li key={s.id}>
            <a href={`#${s.type}`}>{s.title}</a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** Native disclosure. Always open in the editor, so everything stays selectable. */
export function More({ ctx, label, open, children }: { ctx: RenderContext; label: string; open?: boolean; children: ReactNode }) {
  return (
    <details className="pf-more" open={ctx.editable || open || undefined}>
      <summary>{label}</summary>
      <div className="pf-more-body">{children}</div>
    </details>
  );
}

export interface Fact {
  count: number;
  label: string;
}

/** Counts of what the page shows. Hidden sections and projects are not counted. */
export function facts(ctx: RenderContext): Fact[] {
  const { doc } = ctx;
  const shown = new Set(visibleSections(ctx).map((s) => s.type));
  const all: [boolean, number, string, string][] = [
    [shown.has("projects"), doc.projects.filter((p) => p.visible).length, "project", "projects"],
    [shown.has("experience"), doc.experience.length, "role", "roles"],
    [shown.has("skills"), new Set(doc.skills.flatMap((g) => g.items)).size, "skill listed", "skills listed"],
    [shown.has("certifications"), doc.certifications.length, "certification", "certifications"],
  ];
  return all.filter(([on, count]) => on && count > 0).map(([, count, one, many]) => ({ count, label: count === 1 ? one : many }));
}

/** Skills from a visible skills section, for decorative moving strips. */
export function skillStrip(ctx: RenderContext, limit = 14): string[] {
  if (!visibleSections(ctx).some((s) => s.type === "skills")) return [];
  return [...new Set(ctx.doc.skills.flatMap((g) => g.items))].slice(0, limit);
}
