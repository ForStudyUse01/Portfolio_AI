import { z } from "zod";
import { ApiError, authedRoute } from "@/lib/api";
import { slugProblem } from "@/lib/portfolio/publish";
import { addRevision, getPublishState, loadDraft, publish } from "@/lib/portfolio/repository";

/** Publishes the saved draft. The client saves first, so what is public is what was seen. */
export const POST = authedRoute(
  { body: z.object({ slug: z.string().trim().toLowerCase() }), limit: { name: "publish", max: 20, windowSeconds: 60 } },
  async ({ db, user, body }) => {
    const problem = slugProblem(body.slug);
    if (problem) throw new ApiError(422, problem, "invalid_slug");
    const draft = await loadDraft(db, user.id);
    if (!draft) throw new ApiError(404, "Create your portfolio first.");
    if (!draft.doc.profile.name.trim()) throw new ApiError(422, "Add your name before publishing.");

    const result = await publish(db, user.id, draft, body.slug);
    if (!result.ok) throw new ApiError(409, result.reason, "slug_taken");

    // First publish claims the same address as the username, if still free.
    const { data: own } = await db.from("profiles").select("username").eq("id", user.id).single();
    if (!own?.username) await db.from("profiles").update({ username: body.slug }).eq("id", user.id);

    await addRevision(db, user.id, draft.portfolioId, `Published at /u/${body.slug}`, draft.doc);
    return { published: await getPublishState(db, user.id) };
  },
);

export const PATCH = authedRoute({ body: z.object({ isPublic: z.boolean() }) }, async ({ db, user, body }) => {
  const { data, error } = await db
    .from("published_portfolios")
    .update({ is_public: body.isPublic })
    .eq("user_id", user.id)
    .select("slug");
  if (error) throw new Error(error.message);
  if (!data.length) throw new ApiError(404, "Nothing has been published yet.");
  return { published: await getPublishState(db, user.id) };
});
