import Link from "next/link";
import { notFound } from "next/navigation";
import type { PortfolioDoc } from "@/lib/portfolio/schema";
import { findStudy } from "@/lib/portfolio/studies";
import { ProjectUrls, Tech } from "./shared";
import { projectClips } from "@/lib/portfolio/clips";
import { VideoGallery } from "./VideoGallery";
import { ModelViewer } from "./ModelViewer";
import { ProjectGallery } from "./ProjectGallery";
import "./base.css";
import "./showcase.css";
import "./templates/templates.css";
import "./templates/more.css";
import "./templates/studio.css";
import "./templates/collection.css";
import "./cinema.css";
import { themeVars } from "./style";

export function CaseStudy({ doc, id, back }: { doc: PortfolioDoc; id: string; back: string }) {
  const project = findStudy(doc, id);
  if (!project?.caseStudy) notFound();
  const images = [project.imageUrl, ...(project.gallery ?? [])].filter(Boolean);
  const sections = (["challenge", "approach", "outcome"] as const).filter(key => project.caseStudy![key].trim());
  return (
    <main className={`pf pf-study t-${doc.templateId}`} style={themeVars(doc.theme)} data-motion={doc.theme.motion}>
      <div className="pf-wrap">
        <nav aria-label="Case study navigation">
          <Link href={back + "#projects"}>← Back to projects</Link>
          <span>{doc.profile.name}</span>
        </nav>
        <header>
          <h1>{project.title}</h1>
          <p>{project.description}</p>
          <Tech items={project.tech} />
          <ProjectUrls url={project.url} repoUrl={project.isPrivate ? "" : project.repoUrl} />
          <div className="pf-study-index">
            {sections.map((key, i) => <a key={key} href={"#" + key}>0{i + 1} / {key}</a>)}
          </div>
        </header>
        {images[0] && <img className="pf-study-image" src={images[0]} alt={project.title + " cover"} />}
        {project.model && <ModelViewer src={project.model.url} title={project.title} poster={images[0]} />}
        {images.length > 0 && <ProjectGallery title={project.title} images={images} />}
        {sections.map((key, i) => (
          <div key={key}>
            <section id={key} className="pf-study-chapter">
              <h2><small>0{i + 1}</small>{key}</h2>
              <p>{project.caseStudy![key]}</p>
            </section>
            {i === 0 && project.previewVideo && <VideoGallery title={project.title} clips={projectClips(project)} />}
            {images[i + 1] && <img className="pf-study-image" loading="lazy" src={images[i + 1]} alt={project.title + " detail " + (i + 1)} />}
          </div>
        ))}
        <nav><Link href={back + "#projects"}>← All projects</Link><span>{doc.profile.name}</span></nav>
      </div>
    </main>
  );
}
