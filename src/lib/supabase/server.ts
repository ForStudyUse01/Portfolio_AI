import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { cookies, headers } from "next/headers";
import { isLocalDatabase, publicEnv } from "@/lib/env";
import { createLocalClient } from "@/lib/local/client";

/** The address the visitor used, for links to files the built-in database holds. */
async function requestOrigin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "";
  if (!/^[\w.:[\]-]+$/.test(host)) return publicEnv.appUrl;
  return (h.get("x-forwarded-proto") === "https" ? "https://" : "http://") + host;
}

/** Base of the links people share. The built-in database runs wherever you are, so follow the request. */
export const siteUrl = async () => (isLocalDatabase() ? requestOrigin() : publicEnv.appUrl);

/** Client bound to the signed-in user's cookies. Row Level Security applies. */
export async function createSupabaseServer(): Promise<SupabaseClient> {
  const cookieStore = await cookies();
  if (isLocalDatabase()) return createLocalClient({ jar: cookieStore, origin: await requestOrigin() });
  return createServerClient(publicEnv.supabaseUrl, publicEnv.supabaseAnonKey, {
    cookieOptions: { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/" },
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) cookieStore.set(name, value, options);
        } catch {
          // Server Components cannot set cookies; middleware refreshes the session.
        }
      },
    },
  });
}

/** Anonymous client with no cookies, used to render public portfolios. */
export function createSupabaseAnon(): SupabaseClient {
  if (isLocalDatabase()) return createLocalClient({});
  return createClient(publicEnv.supabaseUrl, publicEnv.supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/**
 * Service-role client. Bypasses RLS, so every caller must have authenticated and
 * authorised the user first. Returns null when the key is not configured.
 */
export function createSupabaseAdmin(): SupabaseClient | null {
  if (isLocalDatabase()) return createLocalClient({ admin: true });
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key || !publicEnv.supabaseUrl) return null;
  return createClient(publicEnv.supabaseUrl, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
