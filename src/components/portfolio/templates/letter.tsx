import { Avatar, ContactLinks, el, HeroButton, HeroText, visibleSections, type TemplateProps } from "../shared";
import { SectionBlock } from "./sections";

/** Open Letter: one quiet sheet, set to be read from top to bottom. */
export function Letter({ ctx }: TemplateProps) {
  return (
    <div className="lt-sheet x-tone">
      {visibleSections(ctx).map((s) =>
        s.type === "hero" ? (
          <header key={s.id} {...el(ctx, s.id, "pf-section lt-hero")}>
            <div className="pf-wrap">
              <div className="lt-head">
                <div>
                  <HeroText ctx={ctx} nameClass="lt-name" subClass="lt-sub" />
                </div>
                <Avatar ctx={ctx} />
              </div>
              <div className="lt-meta">
                {ctx.doc.profile.location && <p className="pf-muted">{ctx.doc.profile.location}</p>}
                <ContactLinks ctx={ctx} />
              </div>
              <HeroButton ctx={ctx} />
            </div>
          </header>
        ) : (
          <SectionBlock key={s.id} ctx={ctx} s={s} className={`lt-section lt-${s.type}`} />
        ),
      )}
    </div>
  );
}
