import { Avatar, ContactLinks, el, HeroButton, HeroText, visibleSections, type TemplateProps } from "../shared";
import { SectionBlock } from "./sections";

/** Spec Sheet: a drawing title block, then framed parts on a drafting grid. */
export function Blueprint({ ctx }: TemplateProps) {
  return (
    <div className="pf-wrap bp-sheet">
      {visibleSections(ctx).map((s) =>
        s.type === "hero" ? (
          <header key={s.id} {...el(ctx, s.id, "pf-section bp-block x-tone")}>
            <div className="bp-cell bp-title">
              <HeroText ctx={ctx} nameClass="bp-name" subClass="bp-sub" />
            </div>
            <div className="bp-cell bp-side">
              <Avatar ctx={ctx} />
              {ctx.doc.profile.location && <p>{ctx.doc.profile.location}</p>}
              <HeroButton ctx={ctx} />
            </div>
            <div className="bp-cell bp-foot">
              <ContactLinks ctx={ctx} />
            </div>
          </header>
        ) : (
          <SectionBlock key={s.id} ctx={ctx} s={s} className={`bp-part bp-${s.type} x-tone`} wrap={false} />
        ),
      )}
    </div>
  );
}
