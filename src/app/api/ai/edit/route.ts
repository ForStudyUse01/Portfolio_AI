import { z } from "zod";
import { getAI } from "@/lib/ai/providers";
import { callAI } from "@/lib/ai/route-errors";
import { ApiError, authedRoute } from "@/lib/api";
import { checkChange } from "@/lib/portfolio/changes";
import { describeElement } from "@/lib/portfolio/elements";
import { loadOrCreateDraft } from "@/lib/portfolio/repository";
import { PortfolioDoc } from "@/lib/portfolio/schema";

/** Proposes a change. Nothing is applied to the stored portfolio here. */
export const POST = authedRoute(
  {
    body: z.object({
      instruction: z.string().trim().min(2).max(1000),
      selected: z.string().max(120).nullable(),
      doc: PortfolioDoc,
    }),
    limit: { name: "ai-edit", max: 30, windowSeconds: 300 },
  },
  async ({ db, user, body }) => {
    const { doc, instruction, selected } = body;
    const info = selected ? describeElement(doc, selected) : null;
    if (selected && !info) throw new ApiError(422, "The selected element no longer exists.");

    const ai = await callAI(async () => getAI());
    const change = await callAI(() =>
      ai.editing.propose({
        instruction,
        doc,
        selection: info
          ? { id: info.id, type: info.type, label: info.label, text: info.text, style: doc.styles[info.id] ?? {} }
          : null,
      }),
    );
    const checked = checkChange(doc, change, selected);

    const draft = await loadOrCreateDraft(db, user.id);
    const { data } = await db
      .from("ai_edit_history")
      .insert({
        user_id: user.id,
        portfolio_id: draft.portfolioId,
        target: selected,
        instruction,
        summary: change.summary,
        operations: checked.allowed,
        provider: ai.name,
      })
      .select("id")
      .single();

    return {
      id: data?.id ?? null,
      summary: change.summary,
      operations: checked.allowed,
      rejected: checked.rejected.map((r) => r.reason),
      warnings: checked.warnings,
      broad: checked.broad,
      provider: ai.name,
    };
  },
);

export const PATCH = authedRoute(
  { body: z.object({ id: z.uuid(), status: z.enum(["applied", "discarded"]) }) },
  async ({ db, user, body }) => {
    await db.from("ai_edit_history").update({ status: body.status }).eq("id", body.id).eq("user_id", user.id);
    return { ok: true };
  },
);
