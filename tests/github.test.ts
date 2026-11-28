import { createHmac, generateKeyPairSync } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ writes: [] as string[] }));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseAdmin: () => ({
    from: (table: string) => ({
      insert: async () => ({ error: null }),
      upsert: () => {
        db.writes.push(table);
        return { select: () => ({ single: async () => ({ data: { id: "row" }, error: null }) }) };
      },
    }),
  }),
}));

import { appJwt, installationToken, signState, verifyState, verifyWebhookSignature } from "@/lib/github/app";
import { scoreRepository } from "@/lib/github/ranking";
import { detectFrameworks, isSensitivePath, pickSourceFiles, redactSecrets } from "@/lib/github/safety";
import { linkInstallations, needsReverification, type InstallationRow } from "@/lib/github/service";

const { privateKey } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
  publicKeyEncoding: { type: "spki", format: "pem" },
});

describe("repository safety", () => {
  it("never reads credential, environment or vendored files", () => {
    for (const path of [".env", "api/.env.production", "certs/server.pem", "id_rsa", "config/secrets.yml", ".aws/config", "node_modules/a/index.js", "terraform.tfvars"]) {
      expect(isSensitivePath(path), path).toBe(true);
    }
    expect(isSensitivePath("src/index.ts")).toBe(false);
    const tree = [".env", "src/main.ts", "src/secrets.ts"].map((path) => ({ path, type: "blob", size: 900 }));
    expect(pickSourceFiles(tree)).toEqual(["src/main.ts"]);
  });

  it("scrubs secrets that appear inside allowed files", () => {
    const fake = [
      `ghp_${"a".repeat(36)}`,
      `AKIA${"B".repeat(16)}`,
      "postgres://admin:hunter2pass@db.internal/app",
      'api_key = "q9w8e7r6t5y4"',
    ];
    const clean = redactSecrets(`# Setup\n${fake.join("\n")}`);
    for (const secret of ["ghp_aaaa", "AKIABBBB", "hunter2pass", "q9w8e7r6t5y4"]) expect(clean).not.toContain(secret);
    expect(clean).toContain("# Setup");
  });

  it("detects frameworks from manifests", () => {
    expect(detectFrameworks([{ content: '{"dependencies":{"next":"1","react":"1"}}' }])).toEqual(["Next.js", "React"]);
  });
});

describe("ranking", () => {
  const base = { readmeLength: 0, description: "", isFork: false, isArchived: false, hasTests: false, hasCi: false, hasLicense: false, hasManifest: false, languageCount: 1, commits90d: 0, pushedAt: null, userPinned: false };

  it("explains every point and favours original, documented, chosen work", () => {
    const weak = scoreRepository({ ...base, isFork: true });
    const strong = scoreRepository({ ...base, readmeLength: 2000, hasTests: true, userPinned: true });
    expect(strong.score).toBeGreaterThan(weak.score);
    expect(strong.signals.reduce((n, s) => n + s.points, 0)).toBe(strong.score);
    expect(scoreRepository({ ...base, isFork: true, isArchived: true }).score).toBe(0);
  });
});

describe("GitHub App protocol", () => {
  it("binds state to user, browser and time", () => {
    const state = signState("secret", "user-1", "nonce", 1_000);
    expect(verifyState("secret", state, "user-1", "nonce", 2_000)).toBe(true);
    expect(verifyState("secret", state, "user-2", "nonce", 2_000)).toBe(false);
    expect(verifyState("secret", state, "user-1", "other", 2_000)).toBe(false);
    expect(verifyState("secret", state, "user-1", "nonce", 700_000)).toBe(false);
    expect(verifyState("wrong", state, "user-1", "nonce", 2_000)).toBe(false);
  });

  it("verifies webhook signatures", () => {
    const body = '{"action":"deleted"}';
    const good = `sha256=${createHmac("sha256", "hook").update(body).digest("hex")}`;
    expect(verifyWebhookSignature("hook", body, good)).toBe(true);
    expect(verifyWebhookSignature("hook", `${body} `, good)).toBe(false);
    expect(verifyWebhookSignature("", body, good)).toBe(false);
    expect(verifyWebhookSignature("hook", body, null)).toBe(false);
  });

  it("requests read-only installation tokens", async () => {
    const fetchImpl = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) => Response.json({ token: "t" }, { status: 201 }));
    await expect(installationToken({ appId: "1", privateKey }, 7, fetchImpl)).resolves.toBe("t");
    expect(JSON.parse(String(fetchImpl.mock.calls[0][1]!.body))).toEqual({ permissions: { contents: "read", metadata: "read" } });
    expect(appJwt("1", privateKey).split(".")).toHaveLength(3);
  });

  it("reports removed access plainly", async () => {
    const fetchImpl = async () => new Response("", { status: 404 });
    await expect(installationToken({ appId: "1", privateKey }, 7, fetchImpl)).rejects.toThrow("removed or suspended");
  });

  it("makes organisation access expire until re-verified", () => {
    const row = { owned_by_user: false, connected_at: new Date(0).toISOString() } as InstallationRow;
    expect(needsReverification(row, 25 * 3_600_000)).toBe(true);
    expect(needsReverification(row, 3_600_000)).toBe(false);
    expect(needsReverification({ ...row, owned_by_user: true }, 25 * 3_600_000)).toBe(false);
  });
});

describe("linking an installation", () => {
  beforeEach(() => {
    db.writes.length = 0;
    vi.stubGlobal("fetch", async (input: string | URL | Request) => {
      const url = String(input);
      if (url.includes("/login/oauth/access_token")) return Response.json({ access_token: "user-token" });
      if (url.endsWith("/user")) return Response.json({ id: 1, login: "me" });
      if (url.includes("/user/installations?")) {
        return Response.json({ installations: [{ id: 100, account: { id: 1, login: "me", type: "User" }, repository_selection: "selected", suspended_at: null }] });
      }
      return Response.json({ repositories: [] });
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("refuses an installation id the GitHub user cannot access", async () => {
    await expect(linkInstallations("user-1", "code", 999)).rejects.toMatchObject({ status: 403 });
    expect(db.writes).toEqual([]);
  });
});
