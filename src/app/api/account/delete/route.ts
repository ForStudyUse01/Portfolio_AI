import { z } from "zod";
import { ApiError, authedRoute } from "@/lib/api";
import { disconnectAll } from "@/lib/github/service";
import { logSecurityEvent } from "@/lib/security/events";
import { createSupabaseAdmin } from "@/lib/supabase/server";

export const POST = authedRoute(
  { body: z.object({ confirm: z.string() }), limit: { name: "delete-account", max: 5, windowSeconds: 600 } },
  async ({ db, user, body }) => {
    if (body.confirm.trim().toLowerCase() !== (user.email ?? "").toLowerCase()) {
      throw new ApiError(422, "Type your account email exactly to confirm.");
    }
    const admin = createSupabaseAdmin();
    if (!admin) throw new ApiError(503, "Account deletion needs the service role key to be configured.");

    // External and stored data first; database rows cascade from the auth user.
    await disconnectAll(user.id);
    for (const bucket of ["resumes", "media"]) {
      for (;;) {
        const { data, error } = await admin.storage.from(bucket).list(user.id, { limit: 100 });
        if (error) throw new ApiError(502, "Stored files could not be removed. The account was not deleted; try again.");
        if (!data.length) break;
        const removed = await admin.storage.from(bucket).remove(data.map((f) => `${user.id}/${f.name}`));
        if (removed.error) throw new ApiError(502, "Stored files could not be removed. Try again.");
      }
    }
    const { error } = await admin.auth.admin.deleteUser(user.id);
    if (error) throw new ApiError(502, "The account could not be deleted. Try again.");
    await logSecurityEvent("account_deleted");
    await db.auth.signOut();
    return { deleted: true };
  },
);
