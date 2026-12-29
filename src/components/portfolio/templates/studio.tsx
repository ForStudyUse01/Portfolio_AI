import { Avatar, ContactLinks, el, HeroButton, HeroText, visibleSections, type TemplateProps } from "../shared";
import { ringPose, RING_COUNT } from "../effects/sculpture";
import { SectionBlock } from "./sections";

function Waveform({ depth }: { depth: boolean }) {
  if (depth) return (
    <svg className="st-wave" data-sculpture="" viewBox="-240 -210 480 420" fill="none" stroke="currentColor" aria-hidden="true">
      {Array.from({ length: RING_COUNT }, (_, i) => (
        <circle key={i} r="1" vectorEffect="non-scaling-stroke" {...ringPose(i, 0)} />
      ))}
    </svg>
  );
  return (
    <svg className="st-wave" viewBox="-20 0 550 440" fill="none" stroke="currentColor" aria-hidden="true">
      {Array.from({ length: 56 }, (_, i) => (
        <ellipse key={i} cx={150 + i * 3.3} cy={220} rx={66} ry={186}
          transform={`rotate(${i * 3 - 52} ${150 + i * 3.3} 220)`} />
      ))}
    </svg>
  );
}

export function Studio({ ctx }: TemplateProps) {
  const signal = ctx.doc.templateId === "signal";
  const { location } = ctx.doc.profile;
  return visibleSections(ctx).map((s) =>
    s.type === "hero" ? (
      <header key={s.id} {...el(ctx, s.id, "pf-section st-hero")}>
        <div className="pf-wrap">
          <div className="st-line">
            <span>Portfolio</span>
            {location && <span>{location}</span>}
          </div>
          <div className="st-stage">
            {signal && <Waveform depth={Boolean(ctx.doc.theme.depth3d)} />}
            <div className="st-copy">
              <Avatar ctx={ctx} />
              <HeroText ctx={ctx} nameClass="st-name" subClass="st-sub" />
              <HeroButton ctx={ctx} />
            </div>
          </div>
          <ContactLinks ctx={ctx} className="pf-links st-links" />
        </div>
      </header>
    ) : (
      <SectionBlock key={s.id} ctx={ctx} s={s} className="st-section" />
    ),
  );
}
