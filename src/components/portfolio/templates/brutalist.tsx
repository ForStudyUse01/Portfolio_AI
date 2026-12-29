import { ProjectShowcase } from "../ProjectShowcase";
import { Fragment } from "react";
import type { Section } from "@/lib/portfolio/schema";
import { AnimatedSpan, Terminal, TypingAnimation } from "@/components/visual/hero/terminal";
import {
  animated, Avatar, ContactLinks, dates, el, EmptyHint, HeroButton, HeroText, Paragraphs, ProjectLinks, role, Tech,
  visibleSections, type TemplateProps,
} from "../shared";
import { SectionNav } from "../extras";

/**
 * A short shell session built only from what the page already shows. Hidden
 * sections and hidden projects never reach it.
 */
function Session({ ctx }: TemplateProps) {
  const { doc } = ctx;
  const shown = new Set(visibleSections(ctx).map((s) => s.type));
  const lines: { command: string; output: string[] }[] = [];
  const projects = doc.projects.filter((p) => p.visible).slice(0, 4);
  if (shown.has("projects") && projects.length) {
    lines.push({ command: "ls projects", output: projects.map((p) => p.title) });
  }
  if (shown.has("skills")) {
    const groups = doc.skills.filter((g) => g.items.length).slice(0, 3);
    if (groups.length) lines.push({ command: "cat skills", output: groups.map((g) => `${g.name}: ${g.items.slice(0, 5).join(", ")}`) });
  }
  if (!lines.length) return null;

  const move = animated(ctx);
  const steps = lines.flatMap((l, i) => [
    { key: `c${i}`, command: true, text: `$ ${l.command}` },
    ...l.output.map((text, j) => ({ key: `o${i}.${j}`, command: false, text })),
  ]);

  return (
    <div className="br-session" aria-hidden>
      <Terminal sequence={move} startOnView>
        {steps.map((line) => {
          if (!move) return <span key={line.key} className={line.command ? "br-cmd" : "br-out"}>{line.text}</span>;
          return line.command ? (
            <TypingAnimation key={line.key} className="br-cmd" duration={35}>{line.text}</TypingAnimation>
          ) : (
            <AnimatedSpan key={line.key} className="br-out">{line.text}</AnimatedSpan>
          );
        })}
      </Terminal>
    </div>
  );
}

/** Dark Technical: navy, a fine grid, monospace headings and dense, honest project rows. */
export function Brutalist({ ctx }: TemplateProps) {
  const { doc } = ctx;

  const body = (s: Section) => {
    switch (s.type) {
      case "intro":
        return (
          <div {...el(ctx, "intro.body", "pf-prose br-lede")}>
            <Paragraphs ctx={ctx} text={doc.profile.intro} placeholder="A short introduction." />
          </div>
        );
      case "about":
        return (
          <div {...el(ctx, "about.body", "pf-prose pf-muted")}>
            <Paragraphs ctx={ctx} text={doc.profile.about} placeholder="Tell visitors about yourself." />
          </div>
        );
      case "skills":
        return (
          <dl className="pf-grid br-skills">
            {doc.skills.map((g) => (
              <div key={g.id} {...el(ctx, `skills.${g.id}`, "br-skill")}>
                <dt>{g.name}</dt>
                <dd><Tech items={g.items} /></dd>
              </div>
            ))}
          </dl>
        );
      case "projects":
        if (ctx.showcase) return <ProjectShowcase ctx={ctx} />;
        return (
          <div className="pf-grid br-projects">
            {doc.projects.filter((p) => p.visible).map((p) => (
              <article key={p.id} {...el(ctx, `project.${p.id}`, "pf-card br-project")}>
                {p.imageUrl && <img className="pf-shot" src={p.imageUrl} alt="" />}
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
          <div className="pf-grid br-log">
            {doc.experience.map((e) => (
              <div key={e.id} {...el(ctx, `experience.${e.id}`, "pf-card br-entry")}>
                <p className="br-when">{dates(e.start, e.end)}</p>
                <div>
                  <h3>{role(e)}</h3>
                  {e.location && <p className="pf-muted">{e.location}</p>}
                  <ul>{e.highlights.map((h, i) => <li key={i} className="pf-muted">{h}</li>)}</ul>
                </div>
              </div>
            ))}
          </div>
        );
      case "education":
        return (
          <div className="pf-grid br-log">
            {doc.education.map((e) => (
              <div key={e.id} {...el(ctx, `education.${e.id}`, "pf-card br-entry")}>
                <p className="br-when">{dates(e.start, e.end)}</p>
                <div>
                  <h3>{e.institution}</h3>
                  <p>{[e.qualification, e.field].filter(Boolean).join(", ")}</p>
                  {e.details && <p className="pf-muted">{e.details}</p>}
                </div>
              </div>
            ))}
          </div>
        );
      case "certifications":
        return (
          <ul className="pf-grid">
            {doc.certifications.map((c) => (
              <li key={c.id} {...el(ctx, `certification.${c.id}`, "br-line")}>
                {c.url ? <a href={c.url} rel="noopener noreferrer">{c.name}</a> : c.name}
                <span className="pf-muted"> {[c.issuer, c.date].filter(Boolean).join(", ")}</span>
              </li>
            ))}
          </ul>
        );
      case "achievements":
        return (
          <ul className="pf-grid">
            {doc.achievements.map((a) => <li key={a.id} {...el(ctx, `achievement.${a.id}`, "br-line")}>{a.text}</li>)}
          </ul>
        );
      case "contact":
        return <ContactLinks ctx={ctx} className="pf-links br-contact" />;
      case "custom":
        return (
          <div {...el(ctx, `${s.id}.body`, "pf-prose pf-muted")}>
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
          <header key={s.id} {...el(ctx, s.id, "pf-section br-hero")}>
            <div className="pf-wrap br-hero-grid">
              <div className="br-hero-text">
                <Avatar ctx={ctx} />
                <HeroText ctx={ctx} nameClass="br-name" subClass="br-sub" />
                {doc.profile.location && <p className="br-when">{doc.profile.location}</p>}
                <HeroButton ctx={ctx} />
              </div>
              <Session ctx={ctx} />
            </div>
          </header>
        ) : (
          <Fragment key={s.id}>
            {n === 1 && <SectionNav ctx={ctx} className="pf-nav br-nav" />}
            <section id={s.type} {...el(ctx, s.id, "pf-section br-section")}>
              <div className="pf-wrap">
                <h2 {...el(ctx, `${s.id}.title`, "br-title")}>{s.title}</h2>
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
