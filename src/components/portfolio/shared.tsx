import Link from "next/link";
import { projectClips } from "@/lib/portfolio/clips";
import { VideoPreview } from "./VideoPreview";
import { hasStudy } from "@/lib/portfolio/studies";
import { ModelViewer } from "./ModelViewer";
import { ProjectGallery } from "./ProjectGallery";
import type { ReactNode } from "react";
import { describeElement } from "@/lib/portfolio/elements";
import type { Experience, PortfolioDoc, Section, SocialLink } from "@/lib/portfolio/schema";
import { resolveStyle } from "./style";

export interface RenderContext {
  doc: PortfolioDoc;
  splitText?: boolean;
  fullPage?: boolean;
  caseBase?: string;
  showcase?: boolean;
  /** Adds selection metadata. Always false on public pages. */
  editable: boolean;
  /** Element ids touched by a pending AI proposal. */
  changed: ReadonlySet<string>;
}

export interface TemplateProps {
  ctx: RenderContext;
}

/** Spread onto any editable node: stable id, edit boundary and validated styling. */
export function el(ctx: RenderContext, id: string, className = "") {
  const { style, data } = resolveStyle(id, ctx.doc.styles[id]);
  const editing = ctx.editable
    ? {
        "data-ai-editable": "",
        "data-ai-id": id,
        "data-ai-label": describeElement(ctx.doc, id)?.label ?? id,
        "data-ai-changed": ctx.changed.has(id) ? "true" : undefined,
      }
    : {};
  return { className, style, "data-el": "", ...data, ...editing };
}

export function Paragraphs({ text, placeholder, ctx }: { text: string; placeholder: string; ctx: RenderContext }) {
  const parts = text.split(/\n{2,}/).filter((p) => p.trim());
  if (!parts.length) return ctx.editable ? <p className="pf-placeholder">{placeholder}</p> : null;
  return (
    <>
      {parts.map((p, i) => (
        <p key={i}>{p}</p>
      ))}
    </>
  );
}

/** Entrance and ambient motion run only for visitors, and only if the theme allows it. */
export function animated(ctx: RenderContext): boolean {
  return !ctx.editable && ctx.doc.theme.motion !== "none";
}

export function dates(start: string, end: string): string {
  return [start, end].filter(Boolean).join(" – ");
}

export function role(e: Experience): string {
  return [e.role, e.organization].filter(Boolean).join(", ");
}

/** Whether a section has anything to show to a visitor. */
export function hasContent(doc: PortfolioDoc, s: Section): boolean {
  switch (s.type) {
    case "hero":
      return true;
    case "intro":
      return !!doc.profile.intro.trim();
    case "about":
      return !!doc.profile.about.trim();
    case "skills":
      return doc.skills.some((g) => g.items.length);
    case "projects":
      return doc.projects.some((p) => p.visible);
    case "experience":
      return doc.experience.length > 0;
    case "education":
      return doc.education.length > 0;
    case "certifications":
      return doc.certifications.length > 0;
    case "achievements":
      return doc.achievements.length > 0;
    case "contact": {
      const p = doc.profile;
      return p.links.some((l) => l.url) || (p.showEmail && !!p.email) || (p.showPhone && !!p.phone);
    }
    case "custom":
      return !!s.body.trim();
  }
}

export function visibleSections(ctx: RenderContext): Section[] {
  return ctx.doc.sections.filter((s) => s.visible && (ctx.editable || hasContent(ctx.doc, s)));
}

export function EmptyHint({ ctx, section }: { ctx: RenderContext; section: Section }) {
  if (!ctx.editable || hasContent(ctx.doc, section)) return null;
  return (
    <p className="pf-placeholder">
      This section is empty, so visitors will not see it. Add content in the Content panel.
    </p>
  );
}

export function ExternalLink({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return (
    <a href={href} className={className} target="_blank" rel="noopener noreferrer nofollow">
      {children}
    </a>
  );
}

export function ContactLinks({ ctx, className }: { ctx: RenderContext; className?: string }) {
  const p = ctx.doc.profile;
  const links: SocialLink[] = p.links.filter((l) => l.url);
  return (
    <ul className={className ?? "pf-links"}>
      {p.showEmail && p.email && (
        <li>
          <a href={`mailto:${p.email}`}>{p.email}</a>
        </li>
      )}
      {p.showPhone && p.phone && (
        <li>
          <a href={`tel:${p.phone.replace(/[^+\d]/g, "")}`}>{p.phone}</a>
        </li>
      )}
      {links.map((l) => (
        <li key={l.id}>
          <ExternalLink href={l.url}>{l.label || l.kind}</ExternalLink>
        </li>
      ))}
    </ul>
  );
}

export function ProjectLinks({ project, caseBase }: { caseBase?: string; project: PortfolioDoc["projects"][number] }) {
  const { url, repoUrl, imageUrl, gallery, title } = project;
  return (
    <>
      {imageUrl && <ProjectGallery title={title} images={[imageUrl, ...(gallery ?? [])]} />}
      {project.model && caseBase && <ModelViewer src={project.model.url} title={title} poster={imageUrl} />}
      {project.previewVideo && caseBase && <VideoPreview title={title} clips={projectClips(project)} />}
      {caseBase && hasStudy(project) && <Link className="pf-study-link" href={caseBase + project.id}>Read case study ↗</Link>}
      <ProjectUrls url={url} repoUrl={repoUrl} />
    </>
  );
}

export function ProjectUrls({ url, repoUrl }: { url: string; repoUrl: string }) {
  if (!url && !repoUrl) return null;
  return (
    <p className="pf-project-links">
      {url && <ExternalLink href={url}>Visit project</ExternalLink>}
      {repoUrl && <ExternalLink href={repoUrl}>View code</ExternalLink>}
    </p>
  );
}

export function Tech({ items }: { items: string[] }) {
  if (!items.length) return null;
  return (
    <ul className="pf-tech">
      {items.map((t) => (
        <li key={t}>{t}</li>
      ))}
    </ul>
  );
}

/** Typographic cover for a project with no image: the title's initial over a faint ruled field, tinted from the theme. */
export function ProjectCover({ title }: { title: string }) {
  return (
    <div className="pf-cover" aria-hidden="true">
      <span className="pf-cover-mark">{title.trim().charAt(0).toUpperCase() || "·"}</span>
    </div>
  );
}

export function Avatar({ ctx, className }: { ctx: RenderContext; className?: string }) {
  const { avatarUrl, name } = ctx.doc.profile;
  if (!avatarUrl && !ctx.editable) return null;
  return (
    <div {...el(ctx, "hero.avatar", `pf-avatar ${className ?? ""}`)}>
      {avatarUrl ? (
        // User-supplied remote image; next/image would need every host allow-listed.
        <img src={avatarUrl} alt={name ? `Portrait of ${name}` : "Portrait"} />
      ) : (
        <span aria-hidden>{(name.trim()[0] ?? "?").toUpperCase()}</span>
      )}
    </div>
  );
}

function revealWords(text: string) {
  return text.split(/(\s+)/).map((word, index) => !word.trim() ? word : (
    <span key={index} className="pf-word" style={{ "--word-i": Math.min(index / 2, 10) } as React.CSSProperties}>{word}</span>
  ));
}

export function HeroText({ ctx, nameClass, subClass }: { ctx: RenderContext; nameClass: string; subClass: string }) {
  const p = ctx.doc.profile;
  return (
    <>
        <h1 {...el(ctx, "hero.heading", nameClass)}>{ctx.splitText ? revealWords(p.name) : p.name || (ctx.editable ? "Your name" : "")}</h1>
      <p {...el(ctx, "hero.description", subClass)}>
          {ctx.splitText ? revealWords(p.headline) : p.headline || (ctx.editable ? "Your headline, for example: Backend developer who likes reliable systems" : "")}
      </p>
    </>
  );
}

export function HeroButton({ ctx }: { ctx: RenderContext }) {
  const label = ctx.doc.profile.ctaLabel;
  const target = ctx.doc.sections.find((s) => s.type === "projects" && s.visible && hasContent(ctx.doc, s));
  if (!label || (!target && !ctx.editable)) return null;
  return (
    <a {...el(ctx, "hero.cta", "pf-button")} href="#projects">
      {label}
    </a>
  );
}
