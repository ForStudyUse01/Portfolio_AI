import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { githubConfig, isSupabaseConfigured, publicEnv } from "@/lib/env";
import { GitHubError, verifyState } from "@/lib/github/app";
import { linkInstallations } from "@/lib/github/service";
import { createSupabaseServer } from "@/lib/supabase/server";

const back = (status: string) => NextResponse.redirect(new URL(`/dashboard/github?status=${status}`, publicEnv.appUrl));

export async function GET(request: NextRequest) {
  if (!isSupabaseConfigured() || !githubConfig().configured) return back("not_configured");
  const supabase = await createSupabaseServer();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return NextResponse.redirect(new URL("/login?next=/dashboard/github", publicEnv.appUrl));

  const params = request.nextUrl.searchParams;
  const store = await cookies();
  const nonce = store.get("gh_state_nonce")?.value ?? "";
  store.delete({ name: "gh_state_nonce", path: "/api/github" });

  // Organisation members who cannot install send a request to an owner instead.
  if (params.get("setup_action") === "request") return back("requested");
  if (!verifyState(githubConfig().stateSecret, params.get("state") ?? "", data.user.id, nonce)) return back("bad_state");

  const code = params.get("code");
  if (!code) return back("cancelled");
  const raw = params.get("installation_id");
  const installationId = raw && /^\d{1,18}$/.test(raw) ? Number(raw) : null;

  try {
    const linked = await linkInstallations(data.user.id, code, installationId);
    return back(linked ? "connected" : "none");
  } catch (error) {
    console.error("GitHub callback failed:", error instanceof Error ? error.message : "unknown");
    return back(error instanceof GitHubError && error.status === 403 ? "forbidden" : "failed");
  }
}
