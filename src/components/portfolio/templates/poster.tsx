import { Avatar, ContactLinks, el, HeroButton, HeroText, visibleSections, type TemplateProps } from "../shared";
import { SectionBlock } from "./sections";

/** Cobalt Poster: one solid colour, very wide type and heavy rules. */
export function Poster({ ctx }: TemplateProps) {
  return (
    <>
      {visibleSections(ctx).map((s) =>
        s.type === "hero" ? (
          <header key={s.id} {...el(ctx, s.id, "pf-section ps-hero")}>
            <div className="pf-wrap">
              <HeroText ctx={ctx} nameClass="ps-name" subClass="ps-sub" />
              <div className="ps-foot">
                <Avatar ctx={ctx} />
                {ctx.doc.profile.location && <p>{ctx.doc.profile.location}</p>}
                <HeroButton ctx={ctx} />
              </div>
              <ContactLinks ctx={ctx} className="pf-links ps-links" />
            </div>
          </header>
        ) : (
          <SectionBlock key={s.id} ctx={ctx} s={s} className={`ps-section ps-${s.type}`} />
        ),
      )}
    </>
  );
}
