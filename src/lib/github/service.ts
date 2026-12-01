import "server-only";
import { githubConfig } from "@/lib/env";
import { logSecurityEvent } from "@/lib/security/events";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import {
  appJwt, exchangeCode, gh, GitHubError, installationToken, paginate, revokeUserToken, verifyUserInstallations,
  type Installation, type Repo,
} from "./app";

/** Organisation access is re-checked with the user's own GitHub account this often. */
export const ORG_VERIFICATION_MS = 24 * 60 * 60 * 1000;

export interface InstallationRow {
  id: string;
  user_id: string;
  installation_id: number;
  account_login: string;
  account_type: "User" | "Organization";
  repository_selection: "all" | "selected";
  owned_by_user: boolean;
  status: "active" | "revoked" | "suspended";
  connected_at: string;
}

function admin() {
  const client = createSupabaseAdmin();
  if (!client) throw new GitHubError(503, "GitHub is not fully configured on this deployment.");
  return client;
}

const repoRow = (userId: string, ref: string, r: Repo) => ({
  user_id: userId,
  installation_ref: ref,
  repo_id: r.id,
  full_name: r.full_name,
  is_private: r.private,
  is_fork: r.fork,
  description: (r.description ?? "").slice(0, 600),
  html_url: r.html_url,
  pushed_at: r.pushed_at,
});

async function replaceRepositories(userId: string, ref: string, repos: Repo[]) {
  const db = admin();
  const { data: existing } = await db.from("github_repositories").select("repo_id").eq("installation_ref", ref);
  const keep = new Set(repos.map((r) => r.id));
  const gone = (existing ?? []).map((r) => Number(r.repo_id)).filter((id) => !keep.has(id));
  if (gone.length) await db.from("github_repositories").delete().eq("user_id", userId).in("repo_id", gone);
  if (repos.length) {
    const { error } = await db
      .from("github_repositories")
      .upsert(repos.map((r) => repoRow(userId, ref, r)), { onConflict: "user_id,repo_id" });
    if (error) throw new Error(error.message);
  }
}

/**
 * Completes the OAuth round trip. The user token is used here, to prove access
 * and to list exactly what this person can see, then revoked and discarded.
 */
export async function linkInstallations(userId: string, code: string, installationId: number | null) {
  const config = githubConfig();
  const userToken = await exchangeCode(config, code);
  try {
    return await linkWithToken(userId, userToken, installationId);
  } finally {
    const revoked = await revokeUserToken(config, userToken).catch(() => false);
    if (!revoked) console.warn("The GitHub user token could not be revoked; it expires on its own.");
  }
}

async function linkWithToken(userId: string, userToken: string, installationId: number | null) {
  const { me, installations } = await verifyUserInstallations(userToken);

  if (installationId !== null && !installations.some((i) => i.id === installationId)) {
    await logSecurityEvent("github_install_rejected", userId, { installationId });
    throw new GitHubError(403, "Your GitHub account does not have access to that installation.");
  }

  const db = admin();
  let linked = 0;
  for (const inst of installations as Installation[]) {
    const repos = await paginate<Repo>(`/user/installations/${inst.id}/repositories`, "repositories", userToken);
    const { data, error } = await db
      .from("github_installations")
      .upsert(
        {
          user_id: userId,
          installation_id: inst.id,
          account_login: inst.account.login,
          account_type: inst.account.type,
          repository_selection: inst.repository_selection,
          owned_by_user: inst.account.type === "User" && inst.account.id === me.id,
          status: inst.suspended_at ? "suspended" : "active",
          connected_at: new Date().toISOString(),
        },
        { onConflict: "user_id,installation_id" },
      )
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    await replaceRepositories(userId, data.id, repos);
    linked += 1;
  }
  if (linked) {
    await db.from("user_preferences").update({ github_consent_at: new Date().toISOString() }).eq("user_id", userId);
    await logSecurityEvent("github_connected", userId, { installations: linked });
  }
  return linked;
}

export async function listInstallations(userId: string): Promise<InstallationRow[]> {
  const { data, error } = await admin().from("github_installations").select("*").eq("user_id", userId);
  if (error) throw new Error(error.message);
  return data as InstallationRow[];
}

export const needsReverification = (row: InstallationRow, now = Date.now()) =>
  !row.owned_by_user && now - Date.parse(row.connected_at) > ORG_VERIFICATION_MS;

/** Token for an installation this user linked. Marks it revoked if GitHub says so. */
export async function tokenFor(row: InstallationRow): Promise<string> {
  if (needsReverification(row)) {
    throw new GitHubError(409, `Refresh your GitHub connection to confirm you still have access to ${row.account_login}.`);
  }
  try {
    return await installationToken(githubConfig(), Number(row.installation_id));
  } catch (error) {
    if (error instanceof GitHubError && [401, 403, 404].includes(error.status)) {
      await admin().from("github_installations").update({ status: "revoked" }).eq("id", row.id);
    }
    throw error;
  }
}

/** Re-reads the repository list for installations on the user's own account. */
export async function refreshOwnRepositories(userId: string) {
  for (const row of await listInstallations(userId)) {
    if (!row.owned_by_user) continue;
    const token = await tokenFor(row);
    const repos = await paginate<Repo>("/installation/repositories", "repositories", token);
    await replaceRepositories(userId, row.id, repos);
    await admin().from("github_installations").update({ status: "active" }).eq("id", row.id);
  }
}

/**
 * Removes the link and stored repository data. A personal installation is also
 * uninstalled on GitHub; organisation installations belong to the organisation.
 */
export async function disconnectAll(userId: string) {
  const config = githubConfig();
  const db = createSupabaseAdmin();
  if (!db) return;
  const { data } = await db.from("github_installations").select("*").eq("user_id", userId);
  for (const row of (data ?? []) as InstallationRow[]) {
    if (row.owned_by_user && config.configured) {
      const response = await gh(`/app/installations/${row.installation_id}`, {
        token: appJwt(config.appId, config.privateKey),
        method: "DELETE",
      });
      // 404: already removed on GitHub.
      if (!response.ok && response.status !== 404) {
        throw new GitHubError(502, "GitHub did not confirm the removal. Try again, or uninstall the app in GitHub settings.");
      }
    }
  }
  const { error } = await db.from("github_installations").delete().eq("user_id", userId);
  if (error) throw new Error(error.message);
  if (data?.length) await logSecurityEvent("github_disconnected", userId);
}
