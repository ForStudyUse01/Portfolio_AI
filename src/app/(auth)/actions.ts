"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { hasDatabase, isLocalDatabase, publicEnv } from "@/lib/env";
import { logSecurityEvent } from "@/lib/security/events";
import { rateLimit } from "@/lib/security/rate-limit";
import { safeNextPath } from "@/lib/security/request";
import { createSupabaseAdmin, createSupabaseServer } from "@/lib/supabase/server";

export interface AuthState {
  error?: string;
  notice?: string;
}

const Email = z.string().trim().toLowerCase().email("Enter a valid email address.").max(200);
const Password = z.string().min(10, "Use at least 10 characters.").max(72, "Use 72 characters or fewer.");

async function clientIp() {
  const h = await headers();
  return h.get("cf-connecting-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
}

const NOT_CONFIGURED: AuthState = { error: "Accounts are not set up on this deployment yet." };
const SLOW_DOWN: AuthState = { error: "Too many attempts. Wait a few minutes and try again." };

/** Creates the account and signs in at once: no code and no confirmation email. */
export async function signUp(_: AuthState, form: FormData): Promise<AuthState> {
  if (!hasDatabase()) return NOT_CONFIGURED;
  const parsed = z.object({ email: Email, password: Password, name: z.string().trim().max(120) }).safeParse({
    email: form.get("email"),
    password: form.get("password"),
    name: form.get("name") ?? "",
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (!(await rateLimit(`signup:${await clientIp()}`, 5, 600))) return SLOW_DOWN;

  const admin = createSupabaseAdmin();
  if (!admin) return NOT_CONFIGURED;
  const { email, password, name } = parsed.data;
  const created = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: name },
  });
  if (created.error?.code === "weak_password") return { error: "That password is too easy to guess. Try a longer one." };
  if (created.error) return { error: "We could not create that account. If you already have one, log in instead." };

  const supabase = await createSupabaseServer();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { notice: "Your account is ready. Log in to continue." };
  redirect(safeNextPath(String(form.get("next") ?? "")));
}

export async function logIn(_: AuthState, form: FormData): Promise<AuthState> {
  if (!hasDatabase()) return NOT_CONFIGURED;
  const parsed = z.object({ email: Email, password: z.string().min(1).max(200) }).safeParse({
    email: form.get("email"),
    password: form.get("password"),
  });
  if (!parsed.success) return { error: "Enter your email and password." };

  const ip = await clientIp();
  const allowed =
    (await rateLimit(`login-ip:${ip}`, 30, 600)) && (await rateLimit(`login:${ip}:${parsed.data.email}`, 8, 600));
  if (!allowed) {
    await logSecurityEvent("login_rate_limited", null, { ip });
    return SLOW_DOWN;
  }

  const supabase = await createSupabaseServer();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    await logSecurityEvent("login_failed", null, { ip });
    return {
      error:
        error.code === "email_not_confirmed"
          ? "Confirm your email address first. Look for the link we sent you."
          : "That email and password do not match.",
    };
  }
  redirect(safeNextPath(String(form.get("next") ?? "")));
}

export async function requestPasswordReset(_: AuthState, form: FormData): Promise<AuthState> {
  if (!hasDatabase()) return NOT_CONFIGURED;
  const email = Email.safeParse(form.get("email"));
  if (!email.success) return { error: "Enter a valid email address." };
  if (!(await rateLimit(`reset:${await clientIp()}`, 5, 900))) return SLOW_DOWN;
  if (isLocalDatabase()) return { notice: "This site sends no email, so it cannot reset passwords. Ask the site owner." };
  const supabase = await createSupabaseServer();
  await supabase.auth.resetPasswordForEmail(email.data, {
    redirectTo: `${publicEnv.appUrl}/auth/callback?next=/reset-password`,
  });
  await logSecurityEvent("password_reset_requested");
  return { notice: "If that address has an account, a reset link is on its way." };
}

export async function updatePassword(_: AuthState, form: FormData): Promise<AuthState> {
  if (!hasDatabase()) return NOT_CONFIGURED;
  const password = Password.safeParse(form.get("password"));
  if (!password.success) return { error: password.error.issues[0].message };
  const supabase = await createSupabaseServer();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { error: "That reset link has expired. Request a new one." };
  const { error } = await supabase.auth.updateUser({ password: password.data });
  if (error) return { error: "We could not change the password. Pick one you have not used before." };
  await supabase.auth.signOut({ scope: "others" });
  redirect("/dashboard");
}

export async function signInWithGoogle(): Promise<void> {
  if (!hasDatabase()) redirect("/setup");
  if (isLocalDatabase()) redirect("/login?error=google");
  const supabase = await createSupabaseServer();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${publicEnv.appUrl}/auth/callback` },
  });
  if (error || !data.url) redirect("/login?error=google");
  redirect(data.url);
}

export async function logOut(): Promise<void> {
  if (hasDatabase()) {
    const supabase = await createSupabaseServer();
    await supabase.auth.signOut();
  }
  redirect("/");
}
