import { Fragment } from "react";
import type { Project } from "@/lib/portfolio/schema";
import {
  Avatar, ContactLinks, el, HeroButton, HeroText, ProjectLinks, Tech, visibleSections,
  type RenderContext, type TemplateProps,
} from "../shared";
import { More, SectionNav } from "../extras";
import { SectionBlock, type ProjectRenderer } from "./sections";

/** One row of the index. The image and the stack open on request. */
function Row({ ctx, p }: { ctx: RenderContext; p: Project }) {
  return (
    <article {...el(ctx, `project.${p.id}`, "pf-card x-project")}>
      <div className="x-project-text">
        <h3 {...el(ctx, `project.${p.id}.title`)}>{p.title}</h3>
        <p {...el(ctx, `project.${p.id}.description`)}>{p.description}</p>
        {(p.imageUrl || p.tech.length > 0) && (
          <More ctx={ctx} label={p.imageUrl ? "Image and stack" : "Stack"}>
            {p.imageUrl && <img className="pf-shot" src={p.imageUrl} alt="" />}
            <Tech items={p.tech} />
          </More>
        )}
        <ProjectLinks caseBase={ctx.caseBase} project={p} />
      </div>
    </article>
  );
}

/** Project Index: the work as a wide index, one row each, readable at a glance. */
export function Register({ ctx }: TemplateProps) {
  const project: ProjectRenderer = (p) => <Row key={p.id} ctx={ctx} p={p} />;
  return (
    <>
      {visibleSections(ctx).map((s) =>
        s.type === "hero" ? (
          <Fragment key={s.id}>
          <header {...el(ctx, s.id, "pf-section rg-hero")}>
            <div className="pf-wrap">
              <HeroText ctx={ctx} nameClass="rg-name" subClass="rg-sub" />
              <div className="rg-bar">
                <Avatar ctx={ctx} />
                {ctx.doc.profile.location && <p>{ctx.doc.profile.location}</p>}
                <ContactLinks ctx={ctx} />
                <HeroButton ctx={ctx} />
              </div>
            </div>
          </header>
          <SectionNav ctx={ctx} className="pf-nav rg-nav" />
          </Fragment>
        ) : (
          <SectionBlock key={s.id} ctx={ctx} s={s} project={project} className={`rg-section rg-${s.type}`} />
        ),
      )}
    </>
  );
}
