import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { emptyPortfolio } from "@/lib/portfolio/defaults";
import { loadOrCreateDraft } from "@/lib/portfolio/repository";

/**
 * During a page render Next.js answers a repeated GET from the first response unless the request
 * carries an abort signal. The built-in database makes no requests, so only this test sees it.
 */
function renderingDatabase() {
  const blank = emptyPortfolio();
  let row: Record<string, unknown> | undefined;
  let sections: unknown[] = [];
  const memo = new Map<string, string>();
  const json = (body: string) => new Response(body, { headers: { "content-type": "application/json" } });

  const fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const table = new URL(url).pathname.split("/").pop();
    if (init?.method === "POST") {
      if (table !== "portfolios") {
        const saved = JSON.parse(String(init.body)).p_doc.sections as { id: string }[];
        sections = saved.map((section) => ({ ...section, section_id: section.id }));
        return json("2");
      }
      row = { ...blank, ...JSON.parse(String(init.body)), id: "p1", version: 1, updated_at: "2026-01-01" };
      return json(JSON.stringify(row));
    }
    const stored = table === "portfolios" ? (row ? [row] : []) : table === "portfolio_sections" ? sections : [];
    const answer = JSON.stringify(stored);
    if (init?.signal) return json(answer);
    if (!memo.has(url)) memo.set(url, answer);
    return json(memo.get(url)!);
  };

  return createClient("http://db.test", "key", { global: { fetch }, auth: { persistSession: false } });
}

describe("first visit to the dashboard", () => {
  it("reads back the portfolio it just created", async () => {
    await expect(loadOrCreateDraft(renderingDatabase(), "u1")).resolves.toMatchObject({ portfolioId: "p1" });
  });
});
