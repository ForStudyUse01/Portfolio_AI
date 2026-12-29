import { ProjectShowcase } from "../ProjectShowcase";
import type { CSSProperties } from "react";
import type { Section } from "@/lib/portfolio/schema";
import { Marquee } from "@/components/visual/animations/marquee";
import { Lens } from "@/components/visual/interactions/lens";
import {
  animated, Avatar, ContactLinks, dates, el, EmptyHint, HeroButton, HeroText, Paragraphs, ProjectCover, ProjectLinks, role, Tech,
  visibleSections, type TemplateProps,
} from "../shared";

/** Creative Showcase: very large type, a moving index of the stack, projects that stack as you scroll. */
export function Creative({ ctx }: TemplateProps) {
  const { doc } = ctx;
  const move = animated(ctx);
  const sections = visibleSections(ctx);
  // The strip repeats real skills. It follows the skills section: hide that and the strip goes too.
  const stack = sections.some((s) => s.type === "skills") ? [...new Set(doc.skills.flatMap((g) => g.items))].slice(0, 14) : [];

  const shot = (src: string, title: string) => {
    const image = <img src={src} alt="" />;
    return (
      <div className="cr-shot">
        {ctx.editable ? image : <Lens lensSize={180} ariaLabel={`Magnify the ${title} image`}>{image}</Lens>}
      </div>
    );
  };

  const body = (s: Section) => {
    switch (s.type) {
      case "intro":
        return (
          <div {...el(ctx, "intro.body", "pf-prose cr-lede")}>
            <Paragraphs ctx={ctx} text={doc.profile.intro} placeholder="A short introduction." />
          </div>
        );
      case "about":
        return (
          <div {...el(ctx, "about.body", "pf-prose cr-about")}>
            <Paragraphs ctx={ctx} text={doc.profile.about} placeholder="Tell visitors about yourself." />
          </div>
        );
      case "skills":
        return (
          <div className="pf-grid cr-skills">
            {doc.skills.map((g) => (
              <div key={g.id} {...el(ctx, `skills.${g.id}`, "pf-card cr-skill")}>
                <h3>{g.name}</h3>
                <p>{g.items.join(", ")}</p>
              </div>
            ))}
          </div>
        );
      case "projects":
        if (ctx.showcase) return <ProjectShowcase ctx={ctx} />;
        return (
          <div className="pf-grid cr-deck">
            {doc.projects.filter((p) => p.visible).map((p, i) => (
              <article
                key={p.id}
                {...el(ctx, `project.${p.id}`, `pf-card cr-panel cr-tone-${i % 3} has-image`)}
                data-stack={Math.min(i, 4)}
              >
                <div className="cr-panel-text">
                  <h3 {...el(ctx, `project.${p.id}.title`)}>{p.title}</h3>
                  <p {...el(ctx, `project.${p.id}.description`)}>{p.description}</p>
                  <Tech items={p.tech} />
                  <ProjectLinks caseBase={ctx.caseBase} project={p} />
                </div>
                {p.imageUrl ? shot(p.imageUrl, p.title) : <ProjectCover title={p.title} />}
              </article>
            ))}
          </div>
        );
      case "experience":
        return (
          <div className="pf-grid cr-list">
            {doc.experience.map((e) => (
              <div key={e.id} {...el(ctx, `experience.${e.id}`, "pf-card cr-item")}>
                  <h3>{role(e)}</h3>
                  <p className="cr-when">{[dates(e.start, e.end), e.location].filter(Boolean).join(", ")}</p>
                  <ul>{e.highlights.map((h, i) => <li key={i} className="pf-muted">{h}</li>)}</ul>
              </div>
            ))}
          </div>
        );
      case "education":
        return (
          <div className="pf-grid cr-list">
            {doc.education.map((e) => (
              <div key={e.id} {...el(ctx, `education.${e.id}`, "pf-card cr-item")}>
                <h3>{e.institution}</h3>
                <p>{[e.qualification, e.field].filter(Boolean).join(", ")}</p>
                <p className="cr-when">{dates(e.start, e.end)}</p>
                {e.details && <p className="pf-muted">{e.details}</p>}
              </div>
            ))}
          </div>
        );
      case "certifications":
        return (
          <ul className="pf-grid cr-list">
            {doc.certifications.map((c) => (
              <li key={c.id} {...el(ctx, `certification.${c.id}`, "cr-item")}>
                {c.url ? <a href={c.url} rel="noopener noreferrer">{c.name}</a> : c.name}
                <span className="pf-muted"> {[c.issuer, c.date].filter(Boolean).join(", ")}</span>
              </li>
            ))}
          </ul>
        );
      case "achievements":
        return (
          <ul className="pf-grid cr-list">
            {doc.achievements.map((a) => <li key={a.id} {...el(ctx, `achievement.${a.id}`, "cr-item")}>{a.text}</li>)}
          </ul>
        );
      case "contact":
        return <ContactLinks ctx={ctx} className="pf-links cr-contact" />;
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
      {sections.map((s) =>
        s.type === "hero" ? (
          <header key={s.id} {...el(ctx, s.id, "pf-section cr-hero")}>
            <div className="pf-wrap cr-hero-text">
              <HeroText ctx={ctx} nameClass="cr-name" subClass="cr-sub" />
              <div className="cr-hero-foot">
                <Avatar ctx={ctx} />
                <HeroButton ctx={ctx} />
              </div>
            </div>
            {stack.length > 3 && (
              <div className="cr-strip" aria-hidden>
                {move ? (
                  <Marquee pauseOnHover repeat={3} style={{ "--duration": `${stack.length * 4}s`, "--gap": "3rem" } as CSSProperties}>
                    {stack.map((item) => <span key={item}>{item}</span>)}
                  </Marquee>
                ) : (
                  <div className="cr-strip-still">
                    {stack.slice(0, 8).map((item) => <span key={item}>{item}</span>)}
                  </div>
                )}
              </div>
            )}
          </header>
        ) : (
          <section key={s.id} id={s.type} {...el(ctx, s.id, "pf-section cr-section")}>
            <div className="pf-wrap">
              <h2 {...el(ctx, `${s.id}.title`)}>{s.title}</h2>
              <div className="cr-body">
                {body(s)}
                <EmptyHint ctx={ctx} section={s} />
              </div>
            </div>
          </section>
        ),
      )}
    </>
  );
}
