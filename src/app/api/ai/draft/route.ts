import { z } from "zod";
import { getAI } from "@/lib/ai/providers";
import { callAI } from "@/lib/ai/route-errors";
import { authedRoute } from "@/lib/api";
import { checkChange } from "@/lib/portfolio/changes";
import { PortfolioDoc } from "@/lib/portfolio/schema";

/** Drafts missing introduction copy from facts already in the portfolio. */
export const POST = authedRoute(
  { body: z.object({ doc: PortfolioDoc }), limit: { name: "ai-draft", max: 10, windowSeconds: 300 } },
  async ({ body: { doc } }) => {
    const ai = await callAI(async () => getAI());
    const change = await callAI(() =>
      ai.content.draft({
        name: doc.profile.name,
        headline: doc.profile.headline,
        intro: doc.profile.intro,
        about: doc.profile.about,
        skills: doc.skills.flatMap((g) => g.items),
        roles: doc.experience.map((e) => `${e.role} at ${e.organization}`),
        projects: doc.projects.map((p) => `${p.title}: ${p.description}`),
      }),
    );
    // Copy drafting may only fill these three fields.
    const textOnly = {
      ...change,
      operations: change.operations.filter(
        (o) => o.op === "set_text" && ["intro.body", "about.body", "hero.description"].includes(o.target),
      ),
    };
    const checked = checkChange(doc, textOnly, null);
    return {
      id: null,
      summary: change.summary,
      operations: checked.allowed,
      rejected: [],
      warnings: checked.warnings,
      broad: false,
      provider: ai.name,
    };
  },
);
