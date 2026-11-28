import { NextResponse, type NextRequest } from "next/server";
import { isSupabaseConfigured, publicEnv } from "@/lib/env";
import { safeNextPath } from "@/lib/security/request";
import { createSupabaseServer } from "@/lib/supabase/server";

const TYPES = ["signup", "recovery", "email", "email_change", "invite"] as const;

/** For email templates that link with ?token_hash= (works across devices). */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const tokenHash = params.get("token_hash");
  const type = TYPES.find((t) => t === params.get("type"));
  const next = safeNextPath(params.get("next"), type === "recovery" ? "/reset-password" : "/dashboard");
  if (tokenHash && type && isSupabaseConfigured()) {
    const supabase = await createSupabaseServer();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) return NextResponse.redirect(new URL(next, publicEnv.appUrl));
  }
  return NextResponse.redirect(new URL("/login?error=link", publicEnv.appUrl));
}
