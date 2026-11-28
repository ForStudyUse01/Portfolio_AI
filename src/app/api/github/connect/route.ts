import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { ApiError, authedRoute } from "@/lib/api";
import { githubConfig, publicEnv } from "@/lib/env";
import { signState } from "@/lib/github/app";

/**
 * mode=install    choose all or selected repositories on GitHub
 * mode=authorize  re-verify an existing installation (also used to refresh organisations)
 */
export const GET = authedRoute({ limit: { name: "github-connect", max: 20, windowSeconds: 600 } }, async ({ user, request }) => {
  const config = githubConfig();
  if (!config.configured) throw new ApiError(503, `GitHub is not configured. Missing: ${config.missing.join(", ")}.`);

  const mode = new URL(request.url).searchParams.get("mode");
  const nonce = crypto.randomUUID();
  const state = signState(config.stateSecret, user.id, nonce);
  (await cookies()).set("gh_state_nonce", nonce, {
    httpOnly: true,
    sameSite: "lax",
    secure: publicEnv.appUrl.startsWith("https"),
    maxAge: 600,
    path: "/api/github",
  });

  const url =
    mode === "authorize"
      ? new URL("https://github.com/login/oauth/authorize")
      : new URL(`https://github.com/apps/${encodeURIComponent(config.slug)}/installations/new`);
  url.searchParams.set("state", state);
  if (mode === "authorize") url.searchParams.set("client_id", config.clientId);
  return NextResponse.redirect(url);
});
