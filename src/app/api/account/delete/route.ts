import { z } from "zod";
import { removeUserFiles } from "@/lib/account";
import { ApiError, authedRoute } from "@/lib/api";
import { callGitHub } from "@/lib/github/route-errors";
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
    await callGitHub(() => disconnectAll(user.id));
    await removeUserFiles(admin, user.id).catch(() => {
      throw new ApiError(502, "Stored files could not be removed. The account was not deleted; try again.");
    });
    const { error } = await admin.auth.admin.deleteUser(user.id);
    if (error) throw new ApiError(502, "The account could not be deleted. Try again.");
    await logSecurityEvent("account_deleted");
    await db.auth.signOut();
    return { deleted: true };
  },
);
