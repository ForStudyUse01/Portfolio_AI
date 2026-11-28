import { newId } from "@/lib/portfolio/defaults";
import { isSafeUrl, PortfolioDoc, type Project } from "@/lib/portfolio/schema";
import type { RepoAnalysis } from "./analyze";

export interface RepoRecord {
  repo_id: number;
  full_name: string;
  is_private: boolean;
  description: string;
  html_url: string;
  analysis: RepoAnalysis | null;
}

const titleCase = (slug: string) => slug.replace(/[-_]+/g, " ").replace(/\b[a-z]/g, (c) => c.toUpperCase());

export function repoToProject(repo: RepoRecord): Project {
  const a = repo.analysis;
  const homepage = a?.homepage && /^https?:\/\//.test(a.homepage) && isSafeUrl(a.homepage) ? a.homepage : "";
  return {
    id: newId("proj"),
    title: titleCase(repo.full_name.split("/")[1]).slice(0, 200),
    description: (a?.purpose || repo.description || "").slice(0, 4000),
    tech: [...new Set([...(a?.languages.slice(0, 4) ?? []), ...(a?.frameworks ?? [])])].slice(0, 20),
    url: homepage.slice(0, 500),
    // A private repository link is useless to recruiters and reveals its name.
    repoUrl: repo.is_private ? "" : repo.html_url,
    imageUrl: "",
    source: "github",
    githubRepoId: repo.repo_id,
    isPrivate: repo.is_private,
    visible: true,
  };
}

export function addRepositories(doc: PortfolioDoc, repos: RepoRecord[]): { doc: PortfolioDoc; added: number } {
  const have = new Set(doc.projects.map((p) => p.githubRepoId));
  const additions = repos.filter((r) => !have.has(r.repo_id)).map(repoToProject).slice(0, 40 - doc.projects.length);
  return { doc: PortfolioDoc.parse({ ...doc, projects: [...doc.projects, ...additions] }), added: additions.length };
}
