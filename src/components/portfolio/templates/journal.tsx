import { Fragment } from "react";
import { Avatar, ContactLinks, el, HeroButton, HeroText, visibleSections, type TemplateProps } from "../shared";
import { SectionNav } from "../extras";
import { SectionBlock } from "./sections";

/** Research Paper: a title block, an abstract and numbered sections. */
export function Journal({ ctx }: TemplateProps) {
  return (
    <div className="jr-paper">
      {visibleSections(ctx).map((s) =>
        s.type === "hero" ? (
          <Fragment key={s.id}>
          <header {...el(ctx, s.id, "pf-section jr-hero")}>
            <div className="pf-wrap">
              <HeroText ctx={ctx} nameClass="jr-name" subClass="jr-sub" />
              <Avatar ctx={ctx} />
              {ctx.doc.profile.location && <p className="jr-place">{ctx.doc.profile.location}</p>}
              <ContactLinks ctx={ctx} />
              <HeroButton ctx={ctx} />
            </div>
          </header>
          <SectionNav ctx={ctx} className="pf-nav jr-toc" />
          </Fragment>
        ) : (
          <SectionBlock key={s.id} ctx={ctx} s={s} className={`jr-section jr-${s.type}`} />
        ),
      )}
    </div>
  );
}
