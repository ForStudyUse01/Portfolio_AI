import { Avatar, ContactLinks, el, HeroButton, HeroText, visibleSections, type TemplateProps } from "../shared";
import { TemplateScene } from "./TemplateScene";
import { ProjectCard, SectionBlock } from "./sections";

export function Collection({ ctx }: TemplateProps) {
  const { doc } = ctx;
  const sections = visibleSections(ctx);
  const video = doc.templateId === "title-sequence";
  const depth = doc.theme.depth3d;
  const daylight = doc.templateId === "daylight";
  const heroSections = sections.filter(section => section.type === "projects" || section.type === "contact");
  const cover = sections.some(section => section.type === "projects")
    ? doc.projects.find(project => project.visible && project.imageUrl)
    : undefined;

  const print = cover && (
    <figure className="co-cover">
      <img src={cover.imageUrl} alt="" />
      <figcaption>{cover.title}</figcaption>
    </figure>
  );

  return sections.map(section => section.type === "hero" ? (
    <header key={section.id} {...el(ctx, section.id, "pf-section co-hero")}>
      <div className="pf-wrap">
        <div className="co-top">
          {doc.profile.location && <span>{doc.profile.location}</span>}
          {heroSections.length > 0 && (
            <nav aria-label="Portfolio sections">
              {heroSections.map(item => <a href={`#${item.type}`} key={item.id}>{item.title}</a>)}
            </nav>
          )}
        </div>
        <div className="co-stage">
          <div className="co-identity">
            <Avatar ctx={ctx} />
            <HeroText ctx={ctx} nameClass="co-name" subClass="co-summary" />
            <HeroButton ctx={ctx} />
          </div>
          {daylight ? (
            depth ? <TemplateScene kind="relief" /> :
              <div className="co-window" aria-hidden="true"><i /><i /><i /></div>
          ) : video ? (
            depth ? (
              <TemplateScene kind="film">{cover && <img src={cover.imageUrl} alt="" />}</TemplateScene>
            ) :
              <div className="co-aperture" aria-hidden="true"><i /><i /><i /></div>
          ) : print && depth ? (
            <TemplateScene kind="prints">{print}</TemplateScene>
          ) : print}
        </div>
        <ContactLinks ctx={ctx} className="pf-links co-links" />
      </div>
    </header>
  ) : (
    <SectionBlock key={section.id} ctx={ctx} s={section} className={`co-section co-${section.type}`}
      project={project => <ProjectCard key={project.id} ctx={ctx} p={project} className="co-project" />} />
  ));
}
