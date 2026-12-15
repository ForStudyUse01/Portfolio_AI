import { Fragment } from "react";
import { Avatar, ContactLinks, el, HeroButton, HeroText, visibleSections, type TemplateProps } from "../shared";
import { facts } from "../extras";
import { SectionBlock } from "./sections";

/**
 * Bento Board: tiles of different widths on one screenful. Tiles wrap and grow,
 * so reordering or hiding sections never leaves a hole.
 */
export function Bento({ ctx }: TemplateProps) {
  const stats = facts(ctx);
  return (
    <div className="pf-wrap bn-board">
      {visibleSections(ctx).map((s) =>
        s.type === "hero" ? (
          <Fragment key={s.id}>
          <header {...el(ctx, s.id, "pf-section bn-tile bn-hero x-tone")}>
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
          {stats.length > 1 && (
            <ul className="bn-stats">
              {stats.map((f, i) => (
                <li key={f.label} className={`bn-stat bn-stat-${i % 4} x-tone`}>
                  <b data-count={f.count}>{f.count}</b> <span>{f.label}</span>
                </li>
              ))}
            </ul>
          )}
          </Fragment>
        ) : (
          <SectionBlock key={s.id} ctx={ctx} s={s} className={`bn-tile bn-${s.type} x-tone`} wrap={false} />
        ),
      )}
    </div>
  );
}
