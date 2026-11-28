import type { Section } from "@/lib/portfolio/schema";
import {
  Avatar, ContactLinks, dates, el, EmptyHint, HeroButton, HeroText, Paragraphs, ProjectLinks, role, Tech,
  visibleSections, type TemplateProps,
} from "../shared";

/** B: twelve-column grid. Labels hang on the left, content aligns to one edge. */
export function Swiss({ ctx }: TemplateProps) {
  const { doc } = ctx;

  const row = (id: string, key: string, aside: string, children: React.ReactNode) => (
    <div key={key} {...el(ctx, id, "pf-card sw-row")}>
      <p className="sw-aside">{aside}</p>
      <div>{children}</div>
    </div>
  );

  const body = (s: Section) => {
    switch (s.type) {
      case "intro":
        return (
          <div {...el(ctx, "intro.body", "pf-prose sw-lede")}>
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
          <div className="pf-grid sw-stack">
            {doc.skills.map((g) => row(`skills.${g.id}`, g.id, g.name, <p>{g.items.join(", ")}</p>))}
          </div>
        );
      case "projects":
        return (
          <div className="pf-grid sw-stack">
            {doc.projects.filter((p) => p.visible).map((p) => (
              <article key={p.id} {...el(ctx, `project.${p.id}`, "pf-card sw-project")}>
                <h3 {...el(ctx, `project.${p.id}.title`)}>{p.title}</h3>
                <div>
                  {p.imageUrl && <img className="pf-shot" src={p.imageUrl} alt="" />}
                  <p {...el(ctx, `project.${p.id}.description`)}>{p.description}</p>
                  <Tech items={p.tech} />
                  <ProjectLinks url={p.url} repoUrl={p.repoUrl} />
                </div>
              </article>
            ))}
          </div>
        );
      case "experience":
        return (
          <div className="pf-grid sw-stack">
            {doc.experience.map((e) =>
              row(`experience.${e.id}`, e.id, dates(e.start, e.end), (
                <>
                  <h3>{role(e)}</h3>
                  {e.location && <p className="pf-muted">{e.location}</p>}
                  <ul>{e.highlights.map((h, i) => <li key={i}>{h}</li>)}</ul>
                </>
              )),
            )}
          </div>
        );
      case "education":
        return (
          <div className="pf-grid sw-stack">
            {doc.education.map((e) =>
              row(`education.${e.id}`, e.id, dates(e.start, e.end), (
                <>
                  <h3>{e.institution}</h3>
                  <p>{[e.qualification, e.field].filter(Boolean).join(", ")}</p>
                  {e.details && <p className="pf-muted">{e.details}</p>}
                </>
              )),
            )}
          </div>
        );
      case "certifications":
        return (
          <div className="pf-grid sw-stack">
            {doc.certifications.map((c) =>
              row(`certification.${c.id}`, c.id, c.date, (
                <p>
                  {c.url ? <a href={c.url} rel="noopener noreferrer">{c.name}</a> : c.name}
                  {c.issuer && <span className="pf-muted">, {c.issuer}</span>}
                </p>
              )),
            )}
          </div>
        );
      case "achievements":
        return (
          <ul className="pf-grid sw-stack">
            {doc.achievements.map((a) => <li key={a.id} {...el(ctx, `achievement.${a.id}`, "sw-line")}>{a.text}</li>)}
          </ul>
        );
      case "contact":
        return <ContactLinks ctx={ctx} className="pf-links sw-contact" />;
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
          <header key={s.id} {...el(ctx, s.id, "pf-section sw-hero")}>
            <div className="pf-wrap">
              <HeroText ctx={ctx} nameClass="sw-name" subClass="sw-sub" />
              <div className="sw-hero-foot">
                <Avatar ctx={ctx} />
                {doc.profile.location && <p>{doc.profile.location}</p>}
                <HeroButton ctx={ctx} />
              </div>
            </div>
          </header>
        ) : (
          <section key={s.id} id={s.type} {...el(ctx, s.id, "pf-section sw-section")}>
            <div className="pf-wrap sw-grid">
              <h2 {...el(ctx, `${s.id}.title`)}>{s.title}</h2>
              <div className="sw-content">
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
