import { githubConfig } from "@/lib/env";
import { verifyWebhookSignature } from "@/lib/github/app";
import { logSecurityEvent } from "@/lib/security/events";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import { readBoundedBody } from "@/lib/security/body";

/** Keeps access in step when someone uninstalls or changes the app on GitHub. */
export async function POST(request: Request) {
  const bytes = await readBoundedBody(request, 1_000_000);
  if (!bytes) return new Response("too large", { status: 413 });
  const body = new TextDecoder("utf-8", { ignoreBOM: true }).decode(bytes);
  if (!verifyWebhookSignature(githubConfig().webhookSecret, body, request.headers.get("x-hub-signature-256"))) {
    await logSecurityEvent("webhook_bad_signature");
    return new Response("bad signature", { status: 401 });
  }
  const admin = createSupabaseAdmin();
  if (!admin) return new Response("not configured", { status: 503 });

  const event = request.headers.get("x-github-event");
  let payload: { action?: string; installation?: { id: number }; repositories_removed?: { id: number }[] };
  try {
    payload = JSON.parse(body);
  } catch {
    return new Response("bad payload", { status: 400 });
  }
  const id = payload.installation?.id;
  if (!id) return new Response("ignored", { status: 202 });

  if (event === "installation") {
    const table = admin.from("github_installations");
    if (payload.action === "deleted") await table.delete().eq("installation_id", id);
    if (payload.action === "suspend") await table.update({ status: "suspended" }).eq("installation_id", id);
    if (payload.action === "unsuspend") await table.update({ status: "active" }).eq("installation_id", id);
  }
  if (event === "installation_repositories" && payload.repositories_removed?.length) {
    const { data } = await admin.from("github_installations").select("id").eq("installation_id", id);
    if (data?.length) {
      await admin
        .from("github_repositories")
        .delete()
        .in("installation_ref", data.map((r) => r.id))
        .in("repo_id", payload.repositories_removed.map((r) => r.id));
    }
  }
  return new Response("ok");
}
