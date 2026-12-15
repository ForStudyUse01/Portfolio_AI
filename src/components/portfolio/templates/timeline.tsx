import { Avatar, ContactLinks, el, HeroButton, HeroText, visibleSections, type TemplateProps } from "../shared";
import { SectionBlock } from "./sections";

/** Career Timeline: one rail runs down the page and everything hangs from it. */
export function Timeline({ ctx }: TemplateProps) {
  return (
    <div className="pf-wrap tl-track">
      {visibleSections(ctx).map((s) =>
        s.type === "hero" ? (
          <header key={s.id} {...el(ctx, s.id, "pf-section tl-hero")}>
            <Avatar ctx={ctx} />
            <HeroText ctx={ctx} nameClass="tl-name" subClass="tl-sub" />
            {ctx.doc.profile.location && <p className="pf-muted">{ctx.doc.profile.location}</p>}
            <div className="tl-actions">
              <HeroButton ctx={ctx} />
              <ContactLinks ctx={ctx} />
            </div>
          </header>
        ) : (
          <SectionBlock key={s.id} ctx={ctx} s={s} className="tl-section" wrap={false} fold />
        ),
      )}
    </div>
  );
}
