import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

const state = vi.hoisted(() => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = "http://supabase.test";
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon";
  return { user: null as null | { id: string } };
});
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServer: async () => ({ auth: { getUser: async () => ({ data: { user: state.user }, error: null }) } }),
  createSupabaseAdmin: () => null,
}));

import { authedRoute, boundedMultipart } from "@/lib/api";
import { readBoundedBody } from "@/lib/security/body";
import { memoryRateLimit } from "@/lib/security/rate-limit";
import { isSameOrigin, safeNextPath } from "@/lib/security/request";

const handler = vi.fn(async ({ user, body }: { user: { id: string }; body: { n: number } }) => ({ user: user.id, n: body.n }));
const route = authedRoute({ body: z.object({ n: z.number() }), limit: { name: "test", max: 3, windowSeconds: 60 }, maxBytes: 50 }, handler);
const request = (body: string, headers: Record<string, string> = { origin: "http://app.test" }) =>
  new Request("http://app.test/api/x", { method: "POST", body, headers: { host: "app.test", ...headers } });

beforeEach(() => {
  state.user = null;
  handler.mockClear();
  vi.spyOn(console, "info").mockImplementation(() => {});
});

describe("private API routes", () => {
  it("blocks cross-site requests before anything else", async () => {
    state.user = { id: "u1" };
    for (const headers of [{ origin: "http://evil.test" }, {}, { origin: "http://app.test", "sec-fetch-site": "cross-site" }]) {
      expect((await route(request('{"n":1}', headers as Record<string, string>))).status).toBe(403);
    }
    expect(handler).not.toHaveBeenCalled();
  });

  it("requires a signed-in user", async () => {
    expect((await route(request('{"n":1}'))).status).toBe(401);
    expect(handler).not.toHaveBeenCalled();
  });

  it("validates, limits size and rate, and hides internal errors", async () => {
    state.user = { id: "u2" };
    expect((await route(request("nope"))).status).toBe(400);
    expect((await route(request('{"n":"1"}'))).status).toBe(422);
    expect((await route(request(`{"n":1,"pad":"${"x".repeat(60)}"}`))).status).toBe(413);
    expect((await route(request('{"n":1}'))).status).toBe(429);

    state.user = { id: "u3" };
    const ok = await route(request('{"n":5}'));
    expect(await ok.json()).toEqual({ user: "u3", n: 5 });
    expect(ok.headers.get("cache-control")).toBe("no-store");

    vi.spyOn(console, "error").mockImplementation(() => {});
    handler.mockRejectedValueOnce(new Error("relation portfolios does not exist"));
    const failed = await route(request('{"n":5}'));
    expect(failed.status).toBe(500);
    expect(await failed.text()).not.toContain("portfolios");
  });
});

describe("request helpers", () => {
  it("prevents open redirects", () => {
    for (const bad of ["https://evil.test", "//evil.test", "/\\evil.test", "/\t/evil.test", "/\n/evil.test", "/ /evil.test", "", null]) expect(safeNextPath(bad)).toBe("/dashboard");
    expect(safeNextPath("/dashboard/github")).toBe("/dashboard/github");
  });

  it("accepts same-origin fetches", () => {
    expect(isSameOrigin(request("{}", { "sec-fetch-site": "same-origin" }))).toBe(true);
  });

  it("checks the full origin against the request URL", () => {
    expect(isSameOrigin(request("{}", { origin: "https://app.test" }))).toBe(false);
    expect(isSameOrigin(request("{}", { origin: "http://other.test", "x-forwarded-host": "other.test" }))).toBe(false);
  });

  it("limits bytes without requiring Content-Length and accepts valid multipart uploads", async () => {
    const multibyte = request("éééé");
    expect(multibyte.headers.get("content-length")).toBeNull();
    expect(await readBoundedBody(multibyte, 6)).toBeNull();
    const form = new FormData();
    form.set("file", new File(["sample"], "test.txt"));
    const upload = new Request("http://app.test/api/media", { method: "POST", body: form });
    const parsed = await boundedMultipart(upload, 1024);
    expect(await (parsed?.get("file") as File).text()).toBe("sample");
  });

  it("counts attempts per window", () => {
    expect([1, 2, 3].map(() => memoryRateLimit("k", 2, 60, 1000))).toEqual([true, true, false]);
    expect(memoryRateLimit("k", 2, 60, 100_000)).toBe(true);
  });
});
