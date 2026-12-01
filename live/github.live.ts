/**
 * Runs against the GitHub App in .env.local. Read-only. Repository contents are
 * only touched for the installation you name in LIVE_GITHUB_INSTALLATION_ID
 * (use your own). Names and contents are never printed.
 */
import { describe, expect, it } from "vitest";
import { githubConfig, publicEnv } from "@/lib/env";
import { analyzeRepository } from "@/lib/github/analyze";
import { appJwt, ghJson, GitHubError, installationToken, paginate, type Repo } from "@/lib/github/app";

const config = githubConfig();
const installation = Number(process.env.LIVE_GITHUB_INSTALLATION_ID) || 0;
const asApp = () => appJwt(config.appId, config.privateKey);

describe.skipIf(!config.appId || !config.privateKey)("GitHub App (real)", () => {
  it("authenticates as the configured app", async () => {
    const app = await ghJson<{ slug: string }>("/app", { token: asApp() });
    expect(app.slug).toBe(config.slug);
  });

  it("holds read-only contents and metadata permissions and nothing else", async () => {
    const app = await ghJson<{ permissions: Record<string, string> }>("/app", { token: asApp() });
    expect(app.permissions).toEqual({ contents: "read", metadata: "read" });
  });

  it.skipIf(!publicEnv.appUrl.startsWith("https"))("sends webhooks to this deployment", async () => {
    const hook = await ghJson<{ url: string; secret?: string }>("/app/hook/config", { token: asApp() });
    expect(hook.url).toBe(`${publicEnv.appUrl}/api/github/webhook`);
    expect(hook.secret).toBeTruthy();
  });

  it("reports a removed or unknown installation as lost access", async () => {
    await expect(installationToken(config, 1)).rejects.toBeInstanceOf(GitHubError);
  });

  describe.skipIf(!installation)("the named installation", () => {
    it("lists and analyses its repositories, private ones first", async () => {
      const token = await installationToken(config, installation);
      const repos = await paginate<Repo>("/installation/repositories", "repositories", token);
      expect(repos.length).toBeGreaterThan(0);
      const target = repos.find((r) => r.private) ?? repos[0];
      console.info(`repositories: ${repos.length}, private: ${repos.filter((r) => r.private).length}`);

      const { analysis } = await analyzeRepository(target.full_name, token, { deep: true, userPinned: false });
      expect(Array.isArray(analysis.languages)).toBe(true);
      expect(analysis.score).toBeGreaterThanOrEqual(0);
      expect(Object.keys(analysis)).not.toContain("files");
    });
  });
});
