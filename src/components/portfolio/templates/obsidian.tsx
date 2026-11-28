import type { Section } from "@/lib/portfolio/schema";
import { LaptopStage } from "@/components/visual/3d-scenes/LaptopStage";
import { Reveal } from "@/components/visual/animations/Reveal";
import {
  animated, Avatar, ContactLinks, dates, el, EmptyHint, HeroButton, HeroText, Paragraphs, ProjectLinks, role, Tech,
  visibleSections, type TemplateProps,
} from "../shared";

/** Interactive 3D: one real object, studio lit, beside the words. Everything below is quiet. */
export function Obsidian({ ctx }: TemplateProps) {
  const { doc } = ctx;
  const move = animated(ctx);

  const body = (s: Section) => {
    switch (s.type) {
      case "intro":
        return (
          <div {...el(ctx, "intro.body", "pf-prose ob-lede")}>
            <Paragraphs ctx={ctx} text={doc.profile.intro} placeholder="A short introduction." />
          </div>
        );
      case "about":
        return (
          <div {...el(ctx, "about.body", "pf-prose ob-about")}>
            <Paragraphs ctx={ctx} text={doc.profile.about} placeholder="Tell visitors about yourself." />
          </div>
        );
      case "skills":
        return (
          <div className="pf-grid ob-skills">
            {doc.skills.map((g) => (
              <div key={g.id} {...el(ctx, `skills.${g.id}`, "ob-skill")}>
                <h3>{g.name}</h3>
                <Tech items={g.items} />
              </div>
            ))}
          </div>
        );
      case "projects":
        return (
          <div className="pf-grid ob-projects">
            {doc.projects.filter((p) => p.visible).map((p, i) => (
              <Reveal key={p.id} on={move} delay={(i % 2) * 0.08}>
                <article {...el(ctx, `project.${p.id}`, "pf-card ob-plate ob-project")}>
                  {p.imageUrl && <img className="pf-shot" src={p.imageUrl} alt="" />}
                  <h3 {...el(ctx, `project.${p.id}.title`)}>{p.title}</h3>
                  <p {...el(ctx, `project.${p.id}.description`, "pf-muted")}>{p.description}</p>
                  <Tech items={p.tech} />
                  <ProjectLinks url={p.url} repoUrl={p.repoUrl} />
                </article>
              </Reveal>
            ))}
          </div>
        );
      case "experience":
        return (
          <div className="pf-grid">
            {doc.experience.map((e) => (
              <div key={e.id} {...el(ctx, `experience.${e.id}`, "pf-card ob-row")}>
                <h3>{role(e)}</h3>
                <p className="ob-meta">{[dates(e.start, e.end), e.location].filter(Boolean).join(", ")}</p>
                <ul>{e.highlights.map((h, i) => <li key={i} className="pf-muted">{h}</li>)}</ul>
              </div>
            ))}
          </div>
        );
      case "education":
        return (
          <div className="pf-grid">
            {doc.education.map((e) => (
              <div key={e.id} {...el(ctx, `education.${e.id}`, "pf-card ob-row")}>
                <h3>{e.institution}</h3>
                <p>{[e.qualification, e.field].filter(Boolean).join(", ")}</p>
                <p className="ob-meta">{dates(e.start, e.end)}</p>
                {e.details && <p className="pf-muted">{e.details}</p>}
              </div>
            ))}
          </div>
        );
      case "certifications":
        return (
          <ul className="pf-grid">
            {doc.certifications.map((c) => (
              <li key={c.id} {...el(ctx, `certification.${c.id}`, "ob-row")}>
                {c.url ? <a href={c.url} rel="noopener noreferrer">{c.name}</a> : c.name}
                <span className="ob-meta"> {[c.issuer, c.date].filter(Boolean).join(", ")}</span>
              </li>
            ))}
          </ul>
        );
      case "achievements":
        return (
          <ul className="pf-grid">
            {doc.achievements.map((a) => <li key={a.id} {...el(ctx, `achievement.${a.id}`, "ob-row")}>{a.text}</li>)}
          </ul>
        );
      case "contact":
        return <ContactLinks ctx={ctx} className="pf-links ob-contact" />;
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
      {visibleSections(ctx).map((s) =>
        s.type === "hero" ? (
          <header key={s.id} {...el(ctx, s.id, "pf-section ob-hero")}>
            <div className="pf-wrap ob-hero-grid">
              <div className="ob-hero-text">
                <Avatar ctx={ctx} />
                <HeroText ctx={ctx} nameClass="ob-name" subClass="ob-sub" />
                <HeroButton ctx={ctx} />
              </div>
              <LaptopStage
                title={doc.profile.name}
                subtitle={doc.profile.headline}
                live={doc.theme.scene3d}
                animate={doc.theme.motion !== "none"}
              />
            </div>
          </header>
        ) : (
          <section key={s.id} id={s.type} {...el(ctx, s.id, "pf-section ob-section")}>
            <div className="pf-wrap ob-split">
              <h2 {...el(ctx, `${s.id}.title`, "ob-title")}>{s.title}</h2>
              <div>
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
