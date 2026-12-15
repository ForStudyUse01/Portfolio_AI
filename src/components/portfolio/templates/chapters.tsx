import { Avatar, ContactLinks, el, HeroButton, HeroText, visibleSections, type TemplateProps } from "../shared";
import { SectionNav } from "../extras";
import { SectionBlock } from "./sections";

/** Full-Screen Chapters: each section fills its own panel, alternating in colour. */
export function Chapters({ ctx }: TemplateProps) {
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
                <SectionNav ctx={ctx} className="pf-nav ch-index" />
              </div>
            </header>
          );
        }
        // White, cobalt, navy, repeating after the navy opening panel.
        panel += 1;
        return (
          <SectionBlock
            key={s.id}
            ctx={ctx}
            s={s}
            className={`ch-panel ch-tone-${panel % 3} x-tone`}
            lead={
              <p className="ch-number" aria-hidden>
                {String(panel).padStart(2, "0")}
              </p>
            }
          />
        );
      })}
    </>
  );
}
