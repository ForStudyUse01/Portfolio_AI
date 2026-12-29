import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isLocalDatabase, SESSION_COOKIE } from "@/lib/env";
import { isSameOrigin } from "@/lib/security/request";

// Kept as `middleware` (edge runtime): the Cloudflare adapter runs it on Workers.

function contentSecurityPolicy(nonce: string) {
  const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const dev = process.env.NODE_ENV !== "production";
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: https:`,
    "media-src 'self' https: blob:",
    "font-src 'self'",
    `connect-src 'self' blob: ${supabase}${dev ? " ws:" : ""}`,
    "frame-ancestors 'none'",
    "base-uri 'self'",
    // Supabase is listed because Google sign-in redirects through it.
    `form-action 'self' ${supabase} https://github.com https://accounts.google.com`,
    "object-src 'none'",
  ].join("; ");
}

function secureResponse(response: NextResponse, csp: string, privateResponse: boolean) {
  response.headers.set("Content-Security-Policy", csp);
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  if (process.env.NODE_ENV === "production") {
    response.headers.set("Strict-Transport-Security", "max-age=63072000; includeSubDomains");
  }
  if (privateResponse) response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export async function middleware(request: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const csp = contentSecurityPolicy(nonce);
  const path = request.nextUrl.pathname;
  const api = path === "/api" || path.startsWith("/api/");
  const isPrivate = /^\/(dashboard|preview)(\/|$)/.test(path);
  const finish = (response: NextResponse) => secureResponse(response, csp, api || isPrivate);

  // Deployment-level protection on Vercel is mirrored for other hosts.
  if (/(^|\/)\.(git|env)([./]|$)/.test(path)) {
    return secureResponse(new NextResponse("Forbidden", { status: 403 }), csp, true);
  }
  const browserMutation = api && !/^\/(api\/github\/webhook)\/?$/.test(path) &&
    !["GET", "HEAD", "OPTIONS"].includes(request.method);
  if (browserMutation && !isSameOrigin(request)) {
    return finish(NextResponse.json({ error: "This request did not come from the app.", code: "bad_origin" }, { status: 403 }));
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("content-security-policy", csp);

  let response = NextResponse.next({ request: { headers: requestHeaders } });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  const loginRedirect = () => {
    const login = new URL("/login", request.url);
    login.searchParams.set("next", path);
    return finish(NextResponse.redirect(login));
  };

  if (isLocalDatabase()) {
    // The edge runtime cannot open the database, so this only turns away visitors with no
    // cookie at all. requireUser() and authedRoute() check the session itself.
    if (isPrivate && !request.cookies.has(SESSION_COOKIE)) return loginRedirect();
  } else if (url && key && !api && !path.startsWith("/u/")) {
    // Public portfolios never touch the visitor's session.
    const supabase = createServerClient(url, key, {
      cookieOptions: { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/" },
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (list) => {
          for (const { name, value } of list) request.cookies.set(name, value);
          requestHeaders.set("cookie", request.cookies.toString());
          response = NextResponse.next({ request: { headers: requestHeaders } });
          for (const { name, value, options } of list) response.cookies.set(name, value, options);
        },
      },
    });
    // getUser() verifies the token with Supabase and refreshes it when needed.
    const { data } = await supabase.auth.getUser();
    if (isPrivate && !data.user) return loginRedirect();
  } else if (isPrivate) {
    return finish(NextResponse.redirect(new URL("/setup", request.url)));
  }

  return finish(response);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg).*)"],
};
