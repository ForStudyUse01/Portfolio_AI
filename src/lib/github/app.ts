/** GitHub App protocol: signed state, app JWT, installation tokens, REST calls. */
import { createSign, createHmac, timingSafeEqual } from "node:crypto";

export class GitHubError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

const b64url = (v: string | Buffer) => Buffer.from(v).toString("base64url");

function hmac(secret: string, value: string): string {
  return createHmac("sha256", secret).update(value).digest("base64url");
}

function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** `state` binds the round trip to one user, one browser (nonce cookie) and ten minutes. */
export function signState(secret: string, userId: string, nonce: string, now = Date.now()): string {
  const payload = b64url(JSON.stringify({ u: userId, n: nonce, e: now + 600_000 }));
  return `${payload}.${hmac(secret, payload)}`;
}

export function verifyState(secret: string, state: string, userId: string, nonce: string, now = Date.now()): boolean {
  const [payload, signature] = state.split(".");
  if (!secret || !payload || !signature || !safeEqual(signature, hmac(secret, payload))) return false;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString());
    return data.u === userId && data.n === nonce && !!nonce && data.e > now;
  } catch {
    return false;
  }
}

export function verifyWebhookSignature(secret: string, body: string, header: string | null): boolean {
  if (!secret || !header?.startsWith("sha256=")) return false;
  return safeEqual(header.slice(7), createHmac("sha256", secret).update(body).digest("hex"));
}

/** Short-lived (9 minute) JWT that identifies the app itself. */
export function appJwt(appId: string, privateKey: string, now = Date.now()): string {
  const seconds = Math.floor(now / 1000);
  const unsigned = `${b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }))}.${b64url(
    JSON.stringify({ iat: seconds - 60, exp: seconds + 540, iss: appId }),
  )}`;
  return `${unsigned}.${createSign("RSA-SHA256").update(unsigned).sign(privateKey).toString("base64url")}`;
}

export interface GhOptions {
  token: string;
  method?: string;
  accept?: string;
  body?: unknown;
  fetchImpl?: typeof fetch;
}

export async function gh(path: string, options: GhOptions): Promise<Response> {
  const { token, method = "GET", accept = "application/vnd.github+json", body, fetchImpl = fetch } = options;
  const response = await fetchImpl(`https://api.github.com${path}`, {
    method,
    headers: {
      Accept: accept,
      Authorization: `Bearer ${token}`,
      "User-Agent": "yourstory-ai",
      "X-GitHub-Api-Version": "2022-11-28",
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15_000),
  });
  if (response.status === 403 && response.headers.get("x-ratelimit-remaining") === "0") {
    throw new GitHubError(429, "GitHub's rate limit was reached. Try again in a little while.");
  }
  return response;
}

export async function ghJson<T>(path: string, options: GhOptions): Promise<T> {
  const response = await gh(path, options);
  if (!response.ok) throw new GitHubError(response.status, `GitHub request failed (${response.status}).`);
  return (await response.json()) as T;
}

/** Created on demand and never stored. Expires after one hour. */
export async function installationToken(
  config: { appId: string; privateKey: string },
  installationId: number,
  fetchImpl?: typeof fetch,
): Promise<string> {
  const response = await gh(`/app/installations/${installationId}/access_tokens`, {
    token: appJwt(config.appId, config.privateKey),
    method: "POST",
    // Ask for less than the app may hold: read only, nothing else.
    body: { permissions: { contents: "read", metadata: "read" } },
    fetchImpl,
  });
  if (response.status === 404 || response.status === 403 || response.status === 401) {
    throw new GitHubError(response.status, "GitHub access was removed or suspended. Reconnect to continue.");
  }
  if (!response.ok) throw new GitHubError(response.status, "GitHub did not issue an access token.");
  return ((await response.json()) as { token: string }).token;
}

export async function exchangeCode(
  config: { clientId: string; clientSecret: string },
  code: string,
  fetchImpl: typeof fetch = fetch,
): Promise<string> {
  const response = await fetchImpl("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json", "User-Agent": "yourstory-ai" },
    body: JSON.stringify({ client_id: config.clientId, client_secret: config.clientSecret, code }),
    signal: AbortSignal.timeout(15_000),
  });
  const data = (await response.json().catch(() => ({}))) as { access_token?: string };
  if (!response.ok || !data.access_token) throw new GitHubError(401, "GitHub sign-in could not be verified. Try again.");
  return data.access_token;
}

/** Ends a user token as soon as it has served its purpose. */
export async function revokeUserToken(
  config: { clientId: string; clientSecret: string },
  userToken: string,
  fetchImpl: typeof fetch = fetch,
): Promise<boolean> {
  const response = await fetchImpl(`https://api.github.com/applications/${encodeURIComponent(config.clientId)}/token`, {
    method: "DELETE",
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Basic ${Buffer.from(`${config.clientId}:${config.clientSecret}`).toString("base64")}`,
      "User-Agent": "yourstory-ai",
      "X-GitHub-Api-Version": "2022-11-28",
    },
    body: JSON.stringify({ access_token: userToken }),
    signal: AbortSignal.timeout(10_000),
  });
  return response.status === 204;
}

export interface Installation {
  id: number;
  account: { id: number; login: string; type: "User" | "Organization" };
  repository_selection: "all" | "selected";
  suspended_at: string | null;
}

export interface Repo {
  id: number;
  name: string;
  full_name: string;
  private: boolean;
  fork: boolean;
  description: string | null;
  html_url: string;
  homepage: string | null;
  pushed_at: string | null;
  default_branch: string;
  topics?: string[];
  archived: boolean;
  size: number;
  license: unknown;
}

export async function paginate<T>(path: string, key: string, token: string, fetchImpl?: typeof fetch): Promise<T[]> {
  const items: T[] = [];
  for (let page = 1; page <= 10; page++) {
    const sep = path.includes("?") ? "&" : "?";
    const data = await ghJson<Record<string, T[]>>(`${path}${sep}per_page=100&page=${page}`, { token, fetchImpl });
    items.push(...data[key]);
    if (data[key].length < 100) break;
  }
  return items;
}

/**
 * Proves the signed-in GitHub user can access the installation, and returns only
 * the repositories that *they* can see. Never trust an installation_id on its own.
 */
export async function verifyUserInstallations(userToken: string, fetchImpl?: typeof fetch) {
  const me = await ghJson<{ id: number; login: string }>("/user", { token: userToken, fetchImpl });
  const installations = await paginate<Installation>("/user/installations", "installations", userToken, fetchImpl);
  return { me, installations };
}
