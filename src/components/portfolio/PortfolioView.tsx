import type { PortfolioDoc, TemplateId } from "@/lib/portfolio/schema";
import { el, type RenderContext, type TemplateProps } from "./shared";
import { themeVars } from "./style";
import { Effects } from "./effects/Effects";
import { Motion } from "./motion/Motion";
import { Brutalist } from "./templates/brutalist";
import { Creative } from "./templates/creative";
import { Minimal } from "./templates/minimal";
import { Obsidian } from "./templates/obsidian";
import { Swiss } from "./templates/swiss";
import { Dossier } from "./templates/dossier";
import { Timeline } from "./templates/timeline";
import { Bento } from "./templates/bento";
import { Register } from "./templates/register";
import { Gallery } from "./templates/gallery";
import { Poster } from "./templates/poster";
import { Letter } from "./templates/letter";
import { Chapters } from "./templates/chapters";
import { Journal } from "./templates/journal";
import { Blueprint } from "./templates/blueprint";
import { Collection } from "./templates/collection";
import { Studio } from "./templates/studio";
import "./base.css";
import "./cinema.css";
import "./showcase.css";
import "./lighting.css";
import "./templates/studio.css";
import "./templates/collection.css";
import "./templates/templates.css";
import "./templates/more.css";
import "./motion/motion.css";
import "./motion/cinematic.css";
import "./motion/interactions.css";
import "./motion/intro.css";
import { Intro } from "./motion/Intro";
import "./effects/effects.css";

export const TEMPLATES: Record<TemplateId, { name: string; description: string; render: (p: TemplateProps) => React.ReactNode }> = {
  swiss: { name: "Premium Editorial", description: "A large serif masthead, an asymmetric grid and plenty of space.", render: Swiss },
  obsidian: { name: "Interactive 3D", description: "Navy, with one studio-lit 3D object beside your name.", render: Obsidian },
  minimal: { name: "Modern Minimal", description: "Clear hierarchy and tidy project cards that recruiters scan fast.", render: Minimal },
  creative: { name: "Creative Showcase", description: "Very large type and projects that stack as you scroll.", render: Creative },
  brutalist: { name: "Dark Technical", description: "Navy, monospace headings and a short shell session of your work.", render: Brutalist },
  dossier: { name: "Sidebar Résumé", description: "Your details stay beside the record while a recruiter scrolls it.", render: Dossier },
  timeline: { name: "Career Timeline", description: "One rail runs down the page, with every role and date on it.", render: Timeline },
  bento: { name: "Bento Board", description: "Tiles of different widths that show the whole picture at a glance.", render: Bento },
  register: { name: "Project Index", description: "A wide index of your work, one row for each project.", render: Register },
  gallery: { name: "Image Gallery", description: "Large, staggered project images with a magnifier.", render: Gallery },
  poster: { name: "Cobalt Poster", description: "Solid cobalt, very wide type and heavy rules.", render: Poster },
  letter: { name: "Open Letter", description: "One quiet sheet in a serif, read from top to bottom.", render: Letter },
  chapters: { name: "Full-Screen Chapters", description: "Each section fills its own panel, alternating in colour.", render: Chapters },
  journal: { name: "Research Paper", description: "A title block, an abstract and numbered sections.", render: Journal },
  signal: { name: "Night Signal", description: "A luminous waveform beside your name and alternating project spreads.", render: Studio },
  pressbook: { name: "Pressbook", description: "A serif masthead, numbered sections and paired project covers.", render: Studio },
  "field-journal": { name: "Field Journal", description: "Earth tones, a masthead and a full-width lead project.", render: Collection },
  "title-sequence": { name: "Title Sequence", description: "A dark opening frame and widescreen project stills.", render: Collection },
  daylight: { name: "Daylight Studio", description: "Warm color, a split introduction and offset project pairs.", render: Collection },
  blueprint: { name: "Spec Sheet", description: "A drawing title block and framed parts on a drafting grid.", render: Blueprint },
};

const NONE: ReadonlySet<string> = new Set();

export function PortfolioView({
  doc,
  editable = false,
  changed = NONE,
  still = false,
  as: Root = "div",
  caseBase,
}: {
  doc: PortfolioDoc;
  editable?: boolean;
  changed?: ReadonlySet<string>;
  /** A picture of the page, such as a thumbnail: no scroll motion or chrome. */
  still?: boolean;
  as?: "div" | "main";
  caseBase?: string;
}) {
  const animate = !still && !editable && doc.theme.motion !== "none";
  const ctx: RenderContext = {
    doc, editable, changed, caseBase,
    fullPage: animate && Root === "main",
    splitText: animate && doc.theme.splitText,
    showcase: doc.theme.horizontalProjects && doc.projects.filter((p) => p.visible).length > 1,
  };
  const Template = TEMPLATES[doc.templateId].render;
  const transitions = animate && doc.theme.pageTransitions;
  const preloader = animate && Root === "main" && doc.theme.preloader;
  const cinematic = Boolean(animate && doc.theme.cinematicScroll);
  const page = el(ctx, "page", `pf t-${doc.templateId}`);
  // Large name styles shrink for long words instead of breaking them.
  const longestWord = Math.max(1, ...doc.profile.name.split(/[\s-]+/).map((word) => word.length));
  return (
    <Root {...page} style={{ "--pf-word": longestWord, ...themeVars(doc.theme), ...page.style } as React.CSSProperties} data-motion={doc.theme.motion} data-backdrop={doc.theme.backdrop}
      data-cinematic={cinematic || undefined}
      data-transitions={transitions || undefined}
      data-lighting={doc.theme.lighting === "off" ? undefined : doc.theme.lighting}
      data-light-drift={!still && !editable && doc.theme.motion === "lively" ? "true" : undefined}>
      {preloader ? <Intro name={doc.profile.name} /> : transitions && Root === "main" && <div className="pf-curtain" aria-hidden="true" />}
      {!still && <Motion smooth={cinematic && Root === "main"} template={doc.templateId} level={doc.theme.motion} chrome={!editable} />}
      <Template ctx={ctx} />
      <footer className="pf-footer">
        <div className="pf-wrap">{doc.profile.name}</div>
      </footer>
      {!still && <Effects template={doc.templateId} level={doc.theme.motion} editable={editable} theme={doc.theme} projects={doc.projects} />}
    </Root>
  );
}
