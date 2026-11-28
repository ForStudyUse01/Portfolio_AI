import { z } from "zod";
import { ApiError, authedRoute } from "@/lib/api";
import { slugProblem } from "@/lib/portfolio/publish";

export const PATCH = authedRoute(
  {
    body: z.object({
      username: z.string().trim().toLowerCase().optional(),
      displayName: z.string().trim().max(200).optional(),
      confirmBroadChanges: z.boolean().optional(),
    }),
    limit: { name: "profile", max: 30, windowSeconds: 60 },
  },
  async ({ db, user, body }) => {
    const update: Record<string, string> = {};
    if (body.username !== undefined) {
      const problem = slugProblem(body.username);
      if (problem) throw new ApiError(422, problem);
      update.username = body.username;
    }
    if (body.displayName !== undefined) update.display_name = body.displayName;
    if (Object.keys(update).length) {
      const { error } = await db.from("profiles").update(update).eq("id", user.id);
      if (error?.code === "23505") throw new ApiError(409, "That username is taken.");
      if (error) throw new Error(error.message);
    }
    if (body.confirmBroadChanges !== undefined) {
      const { error } = await db
        .from("user_preferences")
        .update({ confirm_broad_changes: body.confirmBroadChanges })
        .eq("user_id", user.id);
      if (error) throw new Error(error.message);
    }
    return { ok: true };
  },
);
