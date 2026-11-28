import type { RepoFacts } from "@/lib/ai/providers";
import { gh, ghJson, GitHubError, type Repo } from "./app";
import { scoreRepository, type Signal } from "./ranking";
import { detectFrameworks, isSensitivePath, MANIFESTS, pickSourceFiles, redactSecrets } from "./safety";

/** Stored per repository. Deliberately contains no source code. */
export interface RepoAnalysis {
  languages: string[];
  frameworks: string[];
  topics: string[];
  readmeExcerpt: string;
  purpose: string;
  commits90d: number;
  hasTests: boolean;
  hasLicense: boolean;
  homepage: string;
  deep: boolean;
  score: number;
  signals: Signal[];
}

interface TreeEntry {
  path: string;
  type: string;
  size?: number;
}

export function commitCountFromLink(link: string | null, returned: number): number {
  const last = link?.match(/[?&]page=(\d+)>; rel="last"/);
  return last ? Number(last[1]) : returned;
}

async function rawFile(fullName: string, path: string, token: string, fetchImpl?: typeof fetch): Promise<string> {
  if (isSensitivePath(path)) return "";
  const response = await gh(`/repos/${fullName}/contents/${path.split("/").map(encodeURIComponent).join("/")}`, {
    token,
    accept: "application/vnd.github.raw+json",
    fetchImpl,
  });
  if (!response.ok) return "";
  return redactSecrets((await response.text()).slice(0, 12_000));
}

/**
 * Basic analysis reads metadata, languages, the README, the file list and a few
 * manifest files. `deep` additionally reads up to five source files.
 */
export async function analyzeRepository(
  fullName: string,
  token: string,
  options: { deep: boolean; userPinned: boolean; fetchImpl?: typeof fetch; now?: number },
): Promise<{ repo: Repo; analysis: RepoAnalysis; facts: RepoFacts }> {
  const { fetchImpl, deep, now = Date.now() } = options;
  if (!/^[\w.-]+\/[\w.-]+$/.test(fullName)) throw new GitHubError(400, "Invalid repository name.");
  const repo = await ghJson<Repo>(`/repos/${fullName}`, { token, fetchImpl });
  const since = new Date(now - 90 * 86_400_000).toISOString();

  const [languagesRes, readmeRes, commitsRes, treeRes] = await Promise.all([
    gh(`/repos/${fullName}/languages`, { token, fetchImpl }),
    gh(`/repos/${fullName}/readme`, { token, fetchImpl, accept: "application/vnd.github.raw+json" }),
    gh(`/repos/${fullName}/commits?per_page=1&since=${since}`, { token, fetchImpl }),
    gh(`/repos/${fullName}/git/trees/${encodeURIComponent(repo.default_branch)}?recursive=1`, { token, fetchImpl }),
  ]);

  const languages = languagesRes.ok
    ? Object.entries((await languagesRes.json()) as Record<string, number>)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([name]) => name)
    : [];
  const readme = readmeRes.ok ? redactSecrets((await readmeRes.text()).slice(0, 8000)) : "";
  // 409 means the repository is empty.
  const commits90d = commitsRes.ok
    ? commitCountFromLink(commitsRes.headers.get("link"), ((await commitsRes.json()) as unknown[]).length)
    : 0;
  const tree = treeRes.ok ? (((await treeRes.json()) as { tree: TreeEntry[] }).tree ?? []) : [];

  const manifestPaths = tree.filter((f) => f.type === "blob" && MANIFESTS.includes(f.path)).slice(0, 3).map((f) => f.path);
  const paths = deep ? [...manifestPaths, ...pickSourceFiles(tree)] : manifestPaths;
  const files = await Promise.all(
    paths.map(async (path) => ({ path, content: await rawFile(fullName, path, token, fetchImpl) })),
  );

  const frameworks = detectFrameworks(files.filter((f) => MANIFESTS.includes(f.path)));
  const hasTests = tree.some((f) => /(^|\/)(tests?|__tests__|spec)(\/|$)|\.(test|spec)\.[a-z]+$|_test\.(go|py)$/i.test(f.path));
  const { score, signals } = scoreRepository(
    {
      readmeLength: readme.length,
      description: repo.description ?? "",
      isFork: repo.fork,
      isArchived: repo.archived,
      hasTests,
      hasCi: tree.some((f) => f.path.startsWith(".github/workflows/")),
      hasLicense: !!repo.license,
      hasManifest: manifestPaths.length > 0,
      languageCount: languages.length,
      commits90d,
      pushedAt: repo.pushed_at,
      userPinned: options.userPinned,
    },
    now,
  );

  const facts: RepoFacts = {
    name: repo.name,
    description: repo.description ?? "",
    topics: repo.topics ?? [],
    languages,
    frameworks,
    readme,
    files,
  };
  return {
    repo,
    facts,
    analysis: {
      languages,
      frameworks,
      topics: facts.topics.slice(0, 20),
      readmeExcerpt: readme.slice(0, 600),
      purpose: (repo.description ?? "").slice(0, 600),
      commits90d,
      hasTests,
      hasLicense: !!repo.license,
      homepage: repo.homepage ?? "",
      deep,
      score,
      signals,
    },
  };
}
