import { Fragment } from "react";
import { Avatar, ContactLinks, el, HeroButton, HeroText, visibleSections, type TemplateProps } from "../shared";
import { skillStrip } from "../extras";
import { SectionBlock } from "./sections";

/** Cobalt Poster: one solid colour, very wide type and heavy rules. */
export function Poster({ ctx }: TemplateProps) {
  const band = skillStrip(ctx);
  return (
    <>
      {visibleSections(ctx).map((s) =>
        s.type === "hero" ? (
          <Fragment key={s.id}>
          <header {...el(ctx, s.id, "pf-section ps-hero")}>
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
          {band.length > 3 && (
            // Repeats the listed skills; it slides as the page scrolls.
            <div className="ps-band" aria-hidden>
              <div>
                {[...band, ...band].map((item, i) => (
                  <span key={i}>{item}</span>
                ))}
              </div>
            </div>
          )}
          </Fragment>
        ) : (
          <SectionBlock key={s.id} ctx={ctx} s={s} className={`ps-section ps-${s.type}`} />
        ),
      )}
    </>
  );
}
