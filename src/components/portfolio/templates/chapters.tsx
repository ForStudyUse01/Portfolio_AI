import { Reveal } from "@/components/visual/animations/Reveal";
import { animated, Avatar, ContactLinks, el, HeroButton, HeroText, visibleSections, type TemplateProps } from "../shared";
import { ProjectCard, SectionBlock, type ProjectRenderer } from "./sections";

/** Full-Screen Chapters: each section fills its own panel, alternating in colour. */
export function Chapters({ ctx }: TemplateProps) {
  const move = animated(ctx);
  const project: ProjectRenderer = (p) => (
    <Reveal key={p.id} on={move}>
      <ProjectCard ctx={ctx} p={p} />
    </Reveal>
  );
  let panel = 0;

  return (
    <>
      {visibleSections(ctx).map((s) => {
        if (s.type === "hero") {
          return (
            <header key={s.id} {...el(ctx, s.id, "pf-section ch-panel ch-hero ch-tone-0 x-tone")}>
              <div className="pf-wrap">
                <Avatar ctx={ctx} />
                <HeroText ctx={ctx} nameClass="ch-name" subClass="ch-sub" />
                {ctx.doc.profile.location && <p className="pf-muted">{ctx.doc.profile.location}</p>}
                <div className="ch-actions">
                  <HeroButton ctx={ctx} />
                  <ContactLinks ctx={ctx} />
                </div>
              </div>
            </header>
          );
        }
        // White, cobalt, navy, repeating after the navy opening panel.
        panel += 1;
        return (
          <SectionBlock key={s.id} ctx={ctx} s={s} project={project} className={`ch-panel ch-tone-${panel % 3} x-tone`} />
        );
      })}
    </>
  );
}
