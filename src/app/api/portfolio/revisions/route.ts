import { authedRoute } from "@/lib/api";

export const GET = authedRoute({}, async ({ db, user }) => {
  const { data, error } = await db
    .from("portfolio_revisions")
    .select("id, label, doc, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(25);
  if (error) throw new Error(error.message);
  return { revisions: data };
});
