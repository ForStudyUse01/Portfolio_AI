import { NextResponse, type NextRequest } from "next/server";
import { isSupabaseConfigured, publicEnv } from "@/lib/env";
import { safeNextPath } from "@/lib/security/request";
import { createSupabaseServer } from "@/lib/supabase/server";

/** Google sign-in, email confirmation and password recovery (PKCE code flow). */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const next = safeNextPath(request.nextUrl.searchParams.get("next"));
  if (code && isSupabaseConfigured()) {
    const supabase = await createSupabaseServer();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, publicEnv.appUrl));
  }
  return NextResponse.redirect(new URL("/login?error=link", publicEnv.appUrl));
}
