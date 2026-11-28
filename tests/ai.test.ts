import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { InferenceClient, parseModelJson, type InferenceConfig } from "@/lib/ai/client";
import { mockEdit } from "@/lib/ai/mock";
import { aiStatus, getAI, modelProviders } from "@/lib/ai/providers";
import { ChangeRequest, checkChange } from "@/lib/portfolio/changes";
import { samplePortfolio } from "@/lib/portfolio/sample";

const task = { task: "t", system: "s", input: { secret: "PRIVATE-DOCUMENT" }, schema: z.object({ ok: z.boolean() }) };
const client = (fetchImpl: typeof fetch, extra: Partial<InferenceConfig> = {}) =>
  new InferenceClient({ protocol: "http", url: "https://model.test/generate", apiKey: "k", model: "m", timeoutMs: 1000, backoffMs: 1, fetchImpl, ...extra });

afterEach(() => vi.restoreAllMocks());

describe("inference client", () => {
  it("retries busy servers and then succeeds, without logging prompts", async () => {
    const log = vi.spyOn(console, "info").mockImplementation(() => {});
    let calls = 0;
    const result = await client(async () => (++calls < 3 ? new Response("", { status: 503 }) : Response.json({ output: { ok: true } }))).generateJson(task);
    expect(result).toEqual({ ok: true });
    expect(calls).toBe(3);
    expect(JSON.stringify(log.mock.calls)).not.toContain("PRIVATE-DOCUMENT");
  });

  it("rejects output that does not match the schema", async () => {
    vi.spyOn(console, "info").mockImplementation(() => {});
    await expect(client(async () => Response.json({ output: { ok: "yes" } })).generateJson(task)).rejects.toMatchObject({ code: "invalid_output" });
    await expect(client(async () => Response.json({ output: "not json" })).generateJson(task)).rejects.toMatchObject({ code: "invalid_output" });
  });

  it("does not retry client errors or timeouts", async () => {
    vi.spyOn(console, "info").mockImplementation(() => {});
    const rejected = vi.fn(async () => new Response("", { status: 400 }));
    await expect(client(rejected).generateJson(task)).rejects.toMatchObject({ code: "rejected" });
    expect(rejected).toHaveBeenCalledTimes(1);

    const slow = vi.fn(async () => {
      throw Object.assign(new Error("slow"), { name: "TimeoutError" });
    });
    await expect(client(slow).generateJson(task)).rejects.toMatchObject({ code: "timeout" });
    expect(slow).toHaveBeenCalledTimes(1);
  });

  it("supports OpenAI-compatible servers and tells the model that input is data", async () => {
    vi.spyOn(console, "info").mockImplementation(() => {});
    const fetchImpl = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) =>
      Response.json({ choices: [{ message: { content: '```json\n{"ok":true}\n```' } }] }),
    );
    await client(fetchImpl, { protocol: "openai-compatible", url: "https://model.test/v1/" }).generateJson(task);
    expect(fetchImpl.mock.calls[0][0]).toBe("https://model.test/v1/chat/completions");
    const body = JSON.parse(String(fetchImpl.mock.calls[0][1]!.body));
    expect(body.messages[0].content).toContain("untrusted data");
    expect(parseModelJson({ already: 1 })).toEqual({ already: 1 });
  });

  it("does not send contact details when editing", async () => {
    vi.spyOn(console, "info").mockImplementation(() => {});
    const fetchImpl = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) => Response.json({ output: { summary: "none", operations: [] } }));
    vi.stubGlobal("fetch", fetchImpl);
    const providers = modelProviders({ protocol: "http", url: "https://model.test", apiKey: "", model: "m", timeoutMs: 1000 }, "m");
    await providers.editing.propose({ instruction: "make it calmer", selection: null, doc: samplePortfolio() });
    expect(String(fetchImpl.mock.calls[0][1]!.body)).not.toContain("mira@example.com");
    vi.unstubAllGlobals();
  });
});

describe("provider selection", () => {
  const env = (values: Record<string, string>) => values as unknown as NodeJS.ProcessEnv;

  it("never uses the mock in production or pretends to be connected", () => {
    expect(aiStatus(env({ MODEL_PROVIDER: "mock", NODE_ENV: "production" })).available).toBe(false);
    expect(() => getAI(env({ MODEL_PROVIDER: "mock", NODE_ENV: "production" }))).toThrow("disabled in production");
    expect(aiStatus(env({})).available).toBe(false);
    expect(aiStatus(env({ MODEL_PROVIDER: "http" })).available).toBe(false);
    expect(getAI(env({ MODEL_PROVIDER: "mock", NODE_ENV: "development" })).name).toBe("mock");
  });

  it("labels mock edits and keeps them within scope", () => {
    const doc = samplePortfolio();
    const change = mockEdit({ instruction: "make this smaller and elegant", selection: { id: "hero.heading", type: "heading", label: "Hero heading", text: doc.profile.name, style: {} }, doc });
    expect(ChangeRequest.safeParse(change).success).toBe(true);
    expect(change.summary).toMatch(/mock/i);
    expect(checkChange(doc, change, "hero.heading").rejected).toEqual([]);
  });
});
