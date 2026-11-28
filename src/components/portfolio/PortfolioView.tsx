import type { PortfolioDoc, TemplateId } from "@/lib/portfolio/schema";
import { el, type RenderContext, type TemplateProps } from "./shared";
import { themeVars } from "./style";
import { Brutalist } from "./templates/brutalist";
import { Creative } from "./templates/creative";
import { Minimal } from "./templates/minimal";
import { Obsidian } from "./templates/obsidian";
import { Swiss } from "./templates/swiss";
import "./base.css";
import "./templates/templates.css";

export const TEMPLATES: Record<TemplateId, { name: string; description: string; render: (p: TemplateProps) => React.ReactNode }> = {
  swiss: { name: "Premium Editorial", description: "A large serif masthead, an asymmetric grid and plenty of space.", render: Swiss },
  obsidian: { name: "Interactive 3D", description: "Navy, with one studio-lit 3D object beside your name.", render: Obsidian },
  minimal: { name: "Modern Minimal", description: "Clear hierarchy and tidy project cards that recruiters scan fast.", render: Minimal },
  creative: { name: "Creative Showcase", description: "Very large type and projects that stack as you scroll.", render: Creative },
  brutalist: { name: "Dark Technical", description: "Navy, monospace headings and a short shell session of your work.", render: Brutalist },
};

const NONE: ReadonlySet<string> = new Set();

export function PortfolioView({
  doc,
  editable = false,
  changed = NONE,
  as: Root = "div",
}: {
  doc: PortfolioDoc;
  editable?: boolean;
  changed?: ReadonlySet<string>;
  as?: "div" | "main";
}) {
  const ctx: RenderContext = { doc, editable, changed };
  const Template = TEMPLATES[doc.templateId].render;
  const page = el(ctx, "page", `pf t-${doc.templateId}`);
  return (
    <Root {...page} style={{ ...themeVars(doc.theme), ...page.style }} data-motion={doc.theme.motion} data-backdrop={doc.theme.backdrop}>
      <Template ctx={ctx} />
      <footer className="pf-footer">
        <div className="pf-wrap">{doc.profile.name}</div>
      </footer>
    </Root>
  );
}
