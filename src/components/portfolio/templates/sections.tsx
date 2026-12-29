/**
 * Section markup shared by the newer templates. Each template decides the layout
 * and styles these class names; the edit boundaries stay the same everywhere.
 */
import { ProjectShowcase } from "../ProjectShowcase";
import type { ReactNode } from "react";
import type { Project, Section } from "@/lib/portfolio/schema";
import {
  ContactLinks, dates, el, EmptyHint, Paragraphs, ProjectCover, ProjectLinks, role, Tech, type RenderContext,
} from "../shared";
import { More } from "../extras";

export type ProjectRenderer = (project: Project, index: number) => ReactNode;

export function ProjectCard({ ctx, p, className = "", media, id }: { ctx: RenderContext; p: Project; className?: string; media?: ReactNode; id?: string }) {
  return (
    <article id={id} {...el(ctx, `project.${p.id}`, `pf-card x-project${p.imageUrl ? " has-image" : ""} ${className}`)}>
      {media ?? (p.imageUrl ? <img className="pf-shot" src={p.imageUrl} alt="" /> : <ProjectCover title={p.title} />)}
      <div className="x-project-text">
        <h3 {...el(ctx, `project.${p.id}.title`)}>{p.title}</h3>
        <p {...el(ctx, `project.${p.id}.description`)}>{p.description}</p>
        <Tech items={p.tech} />
        <ProjectLinks caseBase={ctx.caseBase} project={p} />
      </div>
    </article>
  );
}

function Entry({ ctx, id, when, title, children }: { ctx: RenderContext; id: string; when: string; title: string; children: ReactNode }) {
  return (
    <li {...el(ctx, id, "pf-card x-entry")}>
      <p className="x-when">{when}</p>
      <div className="x-what">
        <h3>{title}</h3>
        {children}
      </div>
    </li>
  );
}

export function SectionBody({ ctx, s, project, fold }: { ctx: RenderContext; s: Section; project?: ProjectRenderer; fold?: boolean }) {
  const { doc } = ctx;
  switch (s.type) {
    case "intro":
      return (
        <div {...el(ctx, "intro.body", "pf-prose x-lede")}>
          <Paragraphs ctx={ctx} text={doc.profile.intro} placeholder="A short introduction." />
        </div>
      );
    case "about":
      return (
        <div {...el(ctx, "about.body", "pf-prose x-about")}>
          <Paragraphs ctx={ctx} text={doc.profile.about} placeholder="Tell visitors about yourself." />
        </div>
      );
    case "skills":
      return (
        <dl className="pf-grid x-skills">
          {doc.skills.map((g) => (
            <div key={g.id} {...el(ctx, `skills.${g.id}`, "x-skill")}>
              <dt>{g.name}</dt>
              <dd>
                <ul className="x-items">
                  {g.items.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </dd>
            </div>
          ))}
        </dl>
      );
    case "projects":
      if (ctx.showcase) return <ProjectShowcase ctx={ctx} />;
      return (
        <div className="pf-grid x-projects">
          {doc.projects
            .filter((p) => p.visible)
            .map((p, i) => (project ? project(p, i) : <ProjectCard key={p.id} ctx={ctx} p={p} />))}
        </div>
      );
    case "experience":
      return (
        <ol className="pf-grid x-entries">
          {doc.experience.map((e, n) => {
            const highlights = e.highlights.length > 0 && (
              <ul className="x-bullets">
                {e.highlights.map((h, i) => (
                  <li key={i}>{h}</li>
                ))}
              </ul>
            );
            return (
              <Entry key={e.id} ctx={ctx} id={`experience.${e.id}`} when={dates(e.start, e.end)} title={role(e)}>
                {e.location && <p className="pf-muted">{e.location}</p>}
                {fold && highlights ? (
                  // The latest role starts open.
                  <More ctx={ctx} label={e.highlights.length === 1 ? "1 highlight" : `${e.highlights.length} highlights`} open={n === 0}>
                    {highlights}
                  </More>
                ) : (
                  highlights
                )}
              </Entry>
            );
          })}
        </ol>
      );
    case "education":
      return (
        <ol className="pf-grid x-entries">
          {doc.education.map((e) => (
            <Entry key={e.id} ctx={ctx} id={`education.${e.id}`} when={dates(e.start, e.end)} title={e.institution}>
              <p>{[e.qualification, e.field].filter(Boolean).join(", ")}</p>
              {e.details && <p className="pf-muted">{e.details}</p>}
            </Entry>
          ))}
        </ol>
      );
    case "certifications":
      return (
        <ul className="pf-grid x-list">
          {doc.certifications.map((c) => (
            <li key={c.id} {...el(ctx, `certification.${c.id}`)}>
              {c.url ? (
                <a href={c.url} rel="noopener noreferrer">
                  {c.name}
                </a>
              ) : (
                c.name
              )}
              <span className="pf-muted"> {[c.issuer, c.date].filter(Boolean).join(", ")}</span>
            </li>
          ))}
        </ul>
      );
    case "achievements":
      return (
        <ul className="pf-grid x-list">
          {doc.achievements.map((a) => (
            <li key={a.id} {...el(ctx, `achievement.${a.id}`)}>
              {a.text}
            </li>
          ))}
        </ul>
      );
    case "contact":
      return <ContactLinks ctx={ctx} className="pf-links x-contact" />;
    case "custom":
      return (
        <div {...el(ctx, `${s.id}.body`, "pf-prose x-about")}>
          <Paragraphs ctx={ctx} text={s.body} placeholder="Write this section's content." />
        </div>
      );
    default:
      return null;
  }
}

/** A titled section. `wrap={false}` is for layouts that provide their own container. */
export function SectionBlock({
  ctx,
  s,
  className,
  project,
  fold,
  lead,
  wrap = true,
}: {
  ctx: RenderContext;
  s: Section;
  className: string;
  project?: ProjectRenderer;
  fold?: boolean;
  /** Sits between the heading and the content. */
  lead?: ReactNode;
  wrap?: boolean;
}) {
  const content = (
    <>
      <h2 {...el(ctx, `${s.id}.title`)}>{s.title}</h2>
      {lead}
      <div className="x-body">
        <SectionBody ctx={ctx} s={s} project={project} fold={fold} />
        <EmptyHint ctx={ctx} section={s} />
      </div>
    </>
  );
  return (
    <section id={s.type} {...el(ctx, s.id, `pf-section ${className}`)}>
      {wrap ? <div className="pf-wrap">{content}</div> : content}
    </section>
  );
}
