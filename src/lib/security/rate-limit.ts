import "server-only";
import { createSupabaseAdmin } from "@/lib/supabase/server";

const memory = new Map<string, { start: number; hits: number }>();

export function memoryRateLimit(key: string, limit: number, windowSeconds: number, now = Date.now()): boolean {
  const entry = memory.get(key);
  if (!entry || now - entry.start > windowSeconds * 1000) {
    if (memory.size > 5000) memory.clear();
    memory.set(key, { start: now, hits: 1 });
    return true;
  }
  entry.hits += 1;
  return entry.hits <= limit;
}

async function digest(value: string): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Database-backed so limits hold across Worker isolates. Falls back to a
 * per-instance counter if the database is unavailable.
 */
export async function rateLimit(name: string, limit: number, windowSeconds: number): Promise<boolean> {
  // Names can contain email and IP addresses, so only a digest is stored.
  const key = await digest(name);
  const admin = createSupabaseAdmin();
  if (admin) {
    const { data, error } = await admin.rpc("check_rate_limit", {
      p_key: key,
      p_limit: limit,
      p_window_seconds: windowSeconds,
    });
    if (!error) return data === true;
  }
  return memoryRateLimit(key, limit, windowSeconds);
}
