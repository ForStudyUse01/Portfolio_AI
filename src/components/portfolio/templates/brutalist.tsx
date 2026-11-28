import type { Section } from "@/lib/portfolio/schema";
import {
  Avatar, ContactLinks, dates, el, EmptyHint, HeroButton, HeroText, Paragraphs, ProjectLinks, role, Tech,
  visibleSections, type TemplateProps,
} from "../shared";

/** C: stacked colour slabs, thick rules, offset shadows. */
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
          <div {...el(ctx, "about.body", "pf-prose br-box")}>
            <Paragraphs ctx={ctx} text={doc.profile.about} placeholder="Tell visitors about yourself." />
          </div>
        );
      case "skills":
        return (
          <div className="pf-grid br-skills">
            {doc.skills.map((g) => (
              <div key={g.id} {...el(ctx, `skills.${g.id}`, "pf-card")}>
                <h3>{g.name}</h3>
                <ul className="br-chips">{g.items.map((i) => <li key={i}>{i}</li>)}</ul>
              </div>
            ))}
          </div>
        );
      case "projects":
        return (
          <div className="pf-grid br-projects">
            {doc.projects.filter((p) => p.visible).map((p) => (
              <article key={p.id} {...el(ctx, `project.${p.id}`, "pf-card br-box br-project")}>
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
          <div className="pf-grid">
            {doc.experience.map((e) => (
              <div key={e.id} {...el(ctx, `experience.${e.id}`, "pf-card br-box")}>
                <h3>{role(e)}</h3>
                <p className="br-when">{[dates(e.start, e.end), e.location].filter(Boolean).join(" / ")}</p>
                <ul>{e.highlights.map((h, i) => <li key={i}>{h}</li>)}</ul>
              </div>
            ))}
          </div>
        );
      case "education":
        return (
          <div className="pf-grid">
            {doc.education.map((e) => (
              <div key={e.id} {...el(ctx, `education.${e.id}`, "pf-card br-box")}>
                <h3>{e.institution}</h3>
                <p>{[e.qualification, e.field].filter(Boolean).join(", ")}</p>
                <p className="br-when">{dates(e.start, e.end)}</p>
                {e.details && <p>{e.details}</p>}
              </div>
            ))}
          </div>
        );
      case "certifications":
        return (
          <ul className="pf-grid">
            {doc.certifications.map((c) => (
              <li key={c.id} {...el(ctx, `certification.${c.id}`, "br-box")}>
                <strong>{c.url ? <a href={c.url} rel="noopener noreferrer">{c.name}</a> : c.name}</strong>{" "}
                {[c.issuer, c.date].filter(Boolean).join(", ")}
              </li>
            ))}
          </ul>
        );
      case "achievements":
        return (
          <ul className="pf-grid">
            {doc.achievements.map((a) => <li key={a.id} {...el(ctx, `achievement.${a.id}`, "br-box")}>{a.text}</li>)}
          </ul>
        );
      case "contact":
        return <ContactLinks ctx={ctx} className="pf-links br-contact" />;
      case "custom":
        return (
          <div {...el(ctx, `${s.id}.body`, "pf-prose br-box")}>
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
          <header key={s.id} {...el(ctx, s.id, "pf-section br-hero")}>
            <div className="pf-wrap">
              <HeroText ctx={ctx} nameClass="br-name" subClass="br-sub br-box" />
              <div className="br-hero-foot">
                <HeroButton ctx={ctx} />
                <Avatar ctx={ctx} />
              </div>
            </div>
          </header>
        ) : (
          <section key={s.id} id={s.type} {...el(ctx, s.id, `pf-section br-section br-tone-${s.type}`)}>
            <div className="pf-wrap">
              <h2 {...el(ctx, `${s.id}.title`, "br-title")}>{s.title}</h2>
              {body(s)}
              <EmptyHint ctx={ctx} section={s} />
            </div>
          </section>
        ),
      )}
    </>
  );
}
