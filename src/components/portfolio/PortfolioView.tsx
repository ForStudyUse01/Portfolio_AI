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
  obsidian: { name: "Obsidian 3D", description: "Dark and metallic, with one quietly lit 3D object.", render: Obsidian },
  swiss: { name: "Swiss Editorial", description: "A strict grid, large type and plenty of space.", render: Swiss },
  brutalist: { name: "Neo Brutalist", description: "Colour slabs, hard edges, loud headings.", render: Brutalist },
  creative: { name: "Creative Developer", description: "An interactive scene and swipeable project panels.", render: Creative },
  minimal: { name: "Minimal Professional", description: "One calm column that recruiters can scan fast.", render: Minimal },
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
