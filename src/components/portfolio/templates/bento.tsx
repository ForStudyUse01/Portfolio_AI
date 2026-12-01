import { Avatar, ContactLinks, el, HeroButton, HeroText, visibleSections, type TemplateProps } from "../shared";
import { SectionBlock } from "./sections";

/**
 * Bento Board: tiles of different widths on one screenful. Tiles wrap and grow,
 * so reordering or hiding sections never leaves a hole.
 */
export function Bento({ ctx }: TemplateProps) {
  return (
    <div className="pf-wrap bn-board">
      {visibleSections(ctx).map((s) =>
        s.type === "hero" ? (
          <header key={s.id} {...el(ctx, s.id, "pf-section bn-tile bn-hero x-tone")}>
            <div className="bn-who">
              <Avatar ctx={ctx} />
              {ctx.doc.profile.location && <p className="pf-muted">{ctx.doc.profile.location}</p>}
            </div>
            <HeroText ctx={ctx} nameClass="bn-name" subClass="bn-sub" />
            <div className="bn-actions">
              <HeroButton ctx={ctx} />
              <ContactLinks ctx={ctx} />
            </div>
          </header>
        ) : (
          <SectionBlock key={s.id} ctx={ctx} s={s} className={`bn-tile bn-${s.type} x-tone`} wrap={false} />
        ),
      )}
    </div>
  );
}
