import { Avatar, ContactLinks, el, HeroButton, HeroText, visibleSections, type TemplateProps } from "../shared";
import { SectionBlock } from "./sections";

/** Sidebar Résumé: identity and navigation stay put while the record scrolls. */
export function Dossier({ ctx }: TemplateProps) {
  const sections = visibleSections(ctx);
  const hero = sections.find((s) => s.type === "hero");
  const rest = sections.filter((s) => s.type !== "hero");

  return (
    <div className="ds-layout">
      <div className="ds-side x-tone">
        <div className="ds-stick">
          {hero && (
            <header {...el(ctx, hero.id, "ds-id")}>
              <Avatar ctx={ctx} />
              <HeroText ctx={ctx} nameClass="ds-name" subClass="ds-sub" />
              {ctx.doc.profile.location && <p className="pf-muted">{ctx.doc.profile.location}</p>}
              <ContactLinks ctx={ctx} className="pf-links ds-links" />
              <HeroButton ctx={ctx} />
            </header>
          )}
          <nav className="ds-nav" aria-label="Sections" data-pf-nav>
            <ul>
              {rest.map((s) => (
                <li key={s.id}>
                  <a href={`#${s.type}`}>{s.title}</a>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </div>
      <div className="ds-main">
        {rest.map((s) => (
          <SectionBlock key={s.id} ctx={ctx} s={s} className="ds-section" fold />
        ))}
      </div>
    </div>
  );
}
