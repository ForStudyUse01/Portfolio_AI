import { LazyScene } from "../scene/LazyScene";
import type { Section } from "@/lib/portfolio/schema";
import {
  Avatar, ContactLinks, dates, el, EmptyHint, HeroButton, HeroText, Paragraphs, ProjectLinks, role, Tech,
  visibleSections, type TemplateProps,
} from "../shared";

/** D: the scene is the hero's stage; projects are full panels you swipe through. */
export function Creative({ ctx }: TemplateProps) {
  const { doc } = ctx;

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
          <div className="pf-grid">
            {doc.skills.map((g) => (
              <div key={g.id} {...el(ctx, `skills.${g.id}`, "pf-card cr-flow")}>
                <h3>{g.name}</h3>
                <ul>{g.items.map((i) => <li key={i}>{i}</li>)}</ul>
              </div>
            ))}
          </div>
        );
      case "projects":
        return (
          <div className="pf-grid cr-rail" tabIndex={0} role="region" aria-label={s.title}>
            {doc.projects.filter((p) => p.visible).map((p) => (
              <article key={p.id} {...el(ctx, `project.${p.id}`, "pf-card cr-panel")}>
                {p.imageUrl && <img className="pf-shot" src={p.imageUrl} alt="" />}
                <h3 {...el(ctx, `project.${p.id}.title`)}>{p.title}</h3>
                <p {...el(ctx, `project.${p.id}.description`)}>{p.description}</p>
                <Tech items={p.tech} />
                <ProjectLinks url={p.url} repoUrl={p.repoUrl} />
              </article>
            ))}
          </div>
        );
      case "experience":
        return (
          <div className="pf-grid cr-line">
            {doc.experience.map((e) => (
              <div key={e.id} {...el(ctx, `experience.${e.id}`, "pf-card cr-node")}>
                <p className="cr-when">{dates(e.start, e.end)}</p>
                <h3>{role(e)}</h3>
                <ul>{e.highlights.map((h, i) => <li key={i} className="pf-muted">{h}</li>)}</ul>
              </div>
            ))}
          </div>
        );
      case "education":
        return (
          <div className="pf-grid cr-line">
            {doc.education.map((e) => (
              <div key={e.id} {...el(ctx, `education.${e.id}`, "pf-card cr-node")}>
                <p className="cr-when">{dates(e.start, e.end)}</p>
                <h3>{e.institution}</h3>
                <p>{[e.qualification, e.field].filter(Boolean).join(", ")}</p>
                {e.details && <p className="pf-muted">{e.details}</p>}
              </div>
            ))}
          </div>
        );
      case "certifications":
        return (
          <ul className="pf-grid">
            {doc.certifications.map((c) => (
              <li key={c.id} {...el(ctx, `certification.${c.id}`, "cr-chip")}>
                {c.url ? <a href={c.url} rel="noopener noreferrer">{c.name}</a> : c.name}
                <span className="pf-muted"> {[c.issuer, c.date].filter(Boolean).join(", ")}</span>
              </li>
            ))}
          </ul>
        );
      case "achievements":
        return (
          <ul className="pf-grid">
            {doc.achievements.map((a) => <li key={a.id} {...el(ctx, `achievement.${a.id}`, "cr-chip")}>{a.text}</li>)}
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
      {visibleSections(ctx).map((s) =>
        s.type === "hero" ? (
          <header key={s.id} {...el(ctx, s.id, "pf-section cr-hero")}>
            {doc.theme.scene3d && (
              <LazyScene kind="field" color={doc.theme.accent ?? "#ff7a59"} animate={doc.theme.motion !== "none"} />
            )}
            <div className="pf-wrap cr-hero-text">
              <Avatar ctx={ctx} />
              <HeroText ctx={ctx} nameClass="cr-name" subClass="cr-sub" />
              <HeroButton ctx={ctx} />
            </div>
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
