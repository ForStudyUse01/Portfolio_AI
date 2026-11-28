import "server-only";
import { createSupabaseAdmin } from "@/lib/supabase/server";

export type SecurityEvent =
  | "login_failed"
  | "login_rate_limited"
  | "password_reset_requested"
  | "account_deleted"
  | "github_connected"
  | "github_disconnected"
  | "github_install_rejected"
  | "webhook_bad_signature"
  | "csrf_blocked";

/** Never pass passwords, tokens, document text or prompts in `detail`. */
export async function logSecurityEvent(
  event: SecurityEvent,
  userId: string | null = null,
  detail: Record<string, string | number | boolean> = {},
) {
  console.info(JSON.stringify({ security: event, userId, ...detail }));
  const admin = createSupabaseAdmin();
  if (admin) await admin.from("security_events").insert({ event, user_id: userId, detail });
}
