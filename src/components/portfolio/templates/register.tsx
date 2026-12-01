import { Avatar, ContactLinks, el, HeroButton, HeroText, visibleSections, type TemplateProps } from "../shared";
import { SectionBlock } from "./sections";

/** Project Index: the work as a wide index, one row each, readable at a glance. */
export function Register({ ctx }: TemplateProps) {
  return (
    <>
      {visibleSections(ctx).map((s) =>
        s.type === "hero" ? (
          <header key={s.id} {...el(ctx, s.id, "pf-section rg-hero")}>
            <div className="pf-wrap">
              <HeroText ctx={ctx} nameClass="rg-name" subClass="rg-sub" />
              <div className="rg-bar">
                <Avatar ctx={ctx} />
                {ctx.doc.profile.location && <p>{ctx.doc.profile.location}</p>}
                <ContactLinks ctx={ctx} />
                <HeroButton ctx={ctx} />
              </div>
            </div>
          </header>
        ) : (
          <SectionBlock key={s.id} ctx={ctx} s={s} className={`rg-section rg-${s.type}`} />
        ),
      )}
    </>
  );
}
