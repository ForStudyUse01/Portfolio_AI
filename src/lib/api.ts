import "server-only";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { z } from "zod";
import { hasDatabase } from "@/lib/env";
import { logSecurityEvent } from "@/lib/security/events";
import { rateLimit } from "@/lib/security/rate-limit";
import { isSameOrigin } from "@/lib/security/request";
import { readBoundedBody } from "@/lib/security/body";
import { createSupabaseServer } from "@/lib/supabase/server";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code = "error",
  ) {
    super(message);
  }
}

export interface ApiContext<T> {
  user: User;
  db: SupabaseClient;
  body: T;
  request: Request;
}

interface Options<S extends z.ZodType> {
  /** JSON body schema. Omit for GET or multipart routes. */
  body?: S;
  limit?: { name: string; max: number; windowSeconds: number };
  maxBytes?: number;
}

export const json = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store" } });

export async function boundedMultipart(request: Request, maxBytes: number) {
  const type = request.headers.get("content-type") ?? "";
  if (!/^multipart\/form-data\s*;/i.test(type)) throw new ApiError(415, "Use a multipart file upload.");
  const bytes = await readBoundedBody(request, maxBytes);
  if (!bytes) throw new ApiError(413, "That upload is too large.");
  return new Response(bytes, { headers: { "Content-Type": type } }).formData().catch(() => null);
}

/** Every private API route goes through here: origin, auth, rate limit, validation, errors. */
export function authedRoute<S extends z.ZodType = z.ZodUndefined>(
  options: Options<S>,
  handler: (ctx: ApiContext<z.infer<S>>) => Promise<unknown>,
) {
  return async (request: Request): Promise<Response> => {
    try {
      if (!hasDatabase()) throw new ApiError(503, "The database is not configured yet.", "not_configured");
      if (request.method !== "GET" && !isSameOrigin(request)) {
        await logSecurityEvent("csrf_blocked", null, { path: new URL(request.url).pathname });
        throw new ApiError(403, "This request did not come from the app.", "bad_origin");
      }

      const db = await createSupabaseServer();
      const { data, error } = await db.auth.getUser();
      if (error || !data.user) throw new ApiError(401, "Sign in to continue.", "unauthenticated");

      if (options.limit) {
        const { name, max, windowSeconds } = options.limit;
        if (!(await rateLimit(`${name}:${data.user.id}`, max, windowSeconds))) {
          throw new ApiError(429, "Too many requests. Wait a moment and try again.", "rate_limited");
        }
      }

      let body: unknown;
      if (options.body) {
        const bytes = await readBoundedBody(request, options.maxBytes ?? 600_000);
        if (!bytes) throw new ApiError(413, "That request is too large.");
        const raw = new TextDecoder().decode(bytes);
        let parsedJson: unknown;
        try {
          parsedJson = JSON.parse(raw || "{}");
        } catch {
          throw new ApiError(400, "The request body is not valid JSON.");
        }
        const parsed = options.body.safeParse(parsedJson);
        if (!parsed.success) {
          const issue = parsed.error.issues[0];
          throw new ApiError(422, `${issue.path.join(".") || "body"}: ${issue.message}`, "invalid");
        }
        body = parsed.data;
      }

      const result = await handler({ user: data.user, db, body: body as z.infer<S>, request });
      return result instanceof Response ? result : json(result ?? { ok: true });
    } catch (error) {
      if (error instanceof ApiError) return json({ error: error.message, code: error.code }, error.status);
      console.error("Unhandled API error:", error instanceof Error ? error.message : "unknown");
      return json({ error: "Something went wrong on our side. Try again.", code: "internal" }, 500);
    }
  };
}
