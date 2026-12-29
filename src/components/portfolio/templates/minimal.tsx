import { ProjectShowcase } from "../ProjectShowcase";
import { Fragment, type ReactNode } from "react";
import type { Project, Section } from "@/lib/portfolio/schema";
import { Safari } from "@/components/visual/illustrations/safari";
import {
  Avatar, ContactLinks, dates, el, EmptyHint, HeroButton, HeroText, Paragraphs, ProjectCover, ProjectLinks, role, Tech,
  visibleSections, type TemplateProps,
} from "../shared";
import { SectionNav } from "../extras";

/** The address bar shows the real project address, or nothing. */
function host(p: Project): string {
  try {
    return new URL(p.url || p.repoUrl).host;
  } catch {
    return "";
  }
}

/** Modern Minimal: a clear hierarchy and tidy project cards a recruiter can scan fast. */
export function Minimal({ ctx }: TemplateProps) {
  const { doc } = ctx;

  const entry = (id: string, key: string, title: string, when: string, children: ReactNode) => (
    <div key={key} {...el(ctx, id, "pf-card mn-entry")}>
      <p className="mn-when">{when}</p>
      <div>
        <h3>{title}</h3>
        {children}
      </div>
    </div>
  );

  const body = (s: Section) => {
    switch (s.type) {
      case "intro":
        return (
          <div {...el(ctx, "intro.body", "pf-prose mn-lede")}>
            <Paragraphs ctx={ctx} text={doc.profile.intro} placeholder="A short introduction." />
          </div>
        );
      case "about":
        return (
          <div {...el(ctx, "about.body", "pf-prose")}>
            <Paragraphs ctx={ctx} text={doc.profile.about} placeholder="Tell visitors about yourself." />
          </div>
        );
      case "skills":
        return (
          <dl className="pf-grid mn-skills">
            {doc.skills.map((g) => (
              <div key={g.id} {...el(ctx, `skills.${g.id}`, "mn-skill")}>
                <dt>{g.name}</dt>
                <dd>{g.items.join(", ")}</dd>
              </div>
            ))}
          </dl>
        );
      case "projects":
        if (ctx.showcase) return <ProjectShowcase ctx={ctx} />;
        return (
          <div className="pf-grid mn-projects">
            {doc.projects.filter((p) => p.visible).map((p) => (
              <article key={p.id} {...el(ctx, `project.${p.id}`, "pf-card mn-project")}>
                {p.imageUrl ? <Safari className="mn-frame" url={host(p)} imageSrc={p.imageUrl} /> : <ProjectCover title={p.title} />}
                <h3 {...el(ctx, `project.${p.id}.title`)}>{p.title}</h3>
                <p {...el(ctx, `project.${p.id}.description`, "pf-muted")}>{p.description}</p>
                <Tech items={p.tech} />
                <ProjectLinks caseBase={ctx.caseBase} project={p} />
              </article>
            ))}
          </div>
        );
      case "experience":
        return (
          <div className="pf-grid mn-entries">
            {doc.experience.map((e) =>
              entry(`experience.${e.id}`, e.id, role(e), dates(e.start, e.end), (
                <ul className="mn-bullets">{e.highlights.map((h, i) => <li key={i}>{h}</li>)}</ul>
              )),
            )}
          </div>
        );
      case "education":
        return (
          <div className="pf-grid mn-entries">
            {doc.education.map((e) =>
              entry(`education.${e.id}`, e.id, e.institution, dates(e.start, e.end), (
                <>
                  <p>{[e.qualification, e.field].filter(Boolean).join(", ")}</p>
                  {e.details && <p className="pf-muted">{e.details}</p>}
                </>
              )),
            )}
          </div>
        );
      case "certifications":
        return (
          <ul className="pf-grid">
            {doc.certifications.map((c) => (
              <li key={c.id} {...el(ctx, `certification.${c.id}`)}>
                {c.url ? <a href={c.url} rel="noopener noreferrer">{c.name}</a> : c.name}
                <span className="pf-muted"> {[c.issuer, c.date].filter(Boolean).join(", ")}</span>
              </li>
            ))}
          </ul>
        );
      case "achievements":
        return (
          <ul className="pf-grid mn-bullets">
            {doc.achievements.map((a) => <li key={a.id} {...el(ctx, `achievement.${a.id}`)}>{a.text}</li>)}
          </ul>
        );
      case "contact":
        return <ContactLinks ctx={ctx} className="pf-links mn-contact" />;
      case "custom":
        return (
          <div {...el(ctx, `${s.id}.body`, "pf-prose")}>
            <Paragraphs ctx={ctx} text={s.body} placeholder="Write this section's content." />
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <>
      {visibleSections(ctx).map((s, n) =>
        s.type === "hero" ? (
          <header key={s.id} {...el(ctx, s.id, "pf-section mn-hero")}>
            <div className="pf-wrap">
              <div className="mn-id">
                <Avatar ctx={ctx} />
                {doc.profile.location && <p className="pf-muted">{doc.profile.location}</p>}
              </div>
              <HeroText ctx={ctx} nameClass="mn-name" subClass="mn-sub" />
              <div className="mn-actions">
                <HeroButton ctx={ctx} />
                <ContactLinks ctx={ctx} />
              </div>
            </div>
          </header>
        ) : (
          <Fragment key={s.id}>
            {n === 1 && <SectionNav ctx={ctx} className="pf-nav mn-nav" />}
            <section id={s.type} {...el(ctx, s.id, "pf-section mn-section")}>
              <div className="pf-wrap">
                <h2 {...el(ctx, `${s.id}.title`)}>{s.title}</h2>
                {body(s)}
                <EmptyHint ctx={ctx} section={s} />
              </div>
            </section>
          </Fragment>
        ),
      )}
    </>
  );
}
