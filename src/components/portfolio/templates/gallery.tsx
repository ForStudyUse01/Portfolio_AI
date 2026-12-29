import { Lens } from "@/components/visual/interactions/lens";
import { animated, Avatar, ContactLinks, el, HeroButton, HeroText, visibleSections, type TemplateProps } from "../shared";
import { ProjectCard, SectionBlock, type ProjectRenderer } from "./sections";

/**
 * Image Gallery: project images hung large and staggered. A project without an
 * image becomes a type plate in the same wall.
 */
export function Gallery({ ctx }: TemplateProps) {
  const zoom = animated(ctx);

  const works = ctx.doc.projects.filter((p) => p.visible);

  const project: ProjectRenderer = (p, i) => (
    <ProjectCard
      key={p.id}
      id={`work-${p.id}`}
      ctx={ctx}
      p={p}
      className={p.imageUrl ? "gl-work" : `gl-work gl-plate gl-tone-${i % 3} x-tone`}
      media={
        p.imageUrl && zoom ? (
          <Lens ariaLabel={`Magnify the image of ${p.title}`} lensSize={190}>
            <img className="pf-shot" src={p.imageUrl} alt="" />
          </Lens>
        ) : undefined
      }
    />
  );

  return (
    <>
      {visibleSections(ctx).map((s) =>
        s.type === "hero" ? (
          <header key={s.id} {...el(ctx, s.id, "pf-section gl-hero")}>
            <div className="pf-wrap">
              <div className="gl-who">
                <Avatar ctx={ctx} />
                {ctx.doc.profile.location && <p className="pf-muted">{ctx.doc.profile.location}</p>}
              </div>
              <HeroText ctx={ctx} nameClass="gl-name" subClass="gl-sub" />
              <div className="gl-actions">
                <HeroButton ctx={ctx} />
                <ContactLinks ctx={ctx} />
              </div>
            </div>
          </header>
        ) : (
          <SectionBlock
            key={s.id}
            ctx={ctx}
            s={s}
            className={`gl-section gl-${s.type}`}
            project={project}
            lead={
              s.type === "projects" && !ctx.showcase && works.length > 2 ? (
                <nav className="gl-strip" aria-label="Works">
                  <ol>
                    {works.map((p) => (
                      <li key={p.id}>
                        <a href={`#work-${p.id}`}>{p.title}</a>
                      </li>
                    ))}
                  </ol>
                </nav>
              ) : undefined
            }
          />
        ),
      )}
    </>
  );
}
