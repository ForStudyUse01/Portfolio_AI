import { el, ProjectCover, ProjectLinks, Tech, type TemplateProps } from "./shared";
import { ProjectRail } from "./ProjectRail";

export function ProjectShowcase({ ctx }: TemplateProps) {
  const projects = ctx.doc.projects.filter((p) => p.visible);
  return (
    <ProjectRail count={projects.length} pin={Boolean(ctx.fullPage)}
      motion={ctx.doc.theme.motion !== "none" && !ctx.editable} depth={Boolean(ctx.doc.theme.depth3d)}>
      {projects.map((p, index) => (
        <article key={p.id} {...el(ctx, `project.${p.id}`, "pf-card pf-slide")}
          aria-label={`${index + 1} of ${projects.length}: ${p.title}`}>
          <div className="pf-slide-visual">
            {p.imageUrl ? <img src={p.imageUrl} alt="" className="pf-shot" loading="lazy" /> : <ProjectCover title={p.title} />}
          </div>
          <div className="pf-slide-copy">
            <h3 {...el(ctx, `project.${p.id}.title`)}>{p.title}</h3>
            <p {...el(ctx, `project.${p.id}.description`)}>{p.description}</p>
            <Tech items={p.tech} />
            <ProjectLinks caseBase={ctx.caseBase} project={p} />
          </div>
        </article>
      ))}
    </ProjectRail>
  );
}
