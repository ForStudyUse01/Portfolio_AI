/** CSRF defence for cookie-authenticated mutations: the request must come from our own origin. */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") return false;
  if (!origin) return site === "same-origin";
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? new URL(request.url).host;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/** Open-redirect guard for `?next=` parameters. */
export function safeNextPath(value: string | null | undefined, fallback = "/dashboard"): string {
  // URL parsers drop tabs and newlines, which would turn "/<tab>/host" into "//host".
  if (!value || !value.startsWith("/") || value.startsWith("//") || /[\\\u0000- \u007f]/.test(value)) return fallback;
  return value;
}
