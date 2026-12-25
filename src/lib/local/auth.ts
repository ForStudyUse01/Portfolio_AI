/** Passwords and sessions for the built-in database. No email is ever sent. */
import "server-only";
import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { SESSION_COOKIE } from "@/lib/env";
import { read, transaction, type UserRow } from "./store";

const scrypt = promisify(scryptCallback) as (password: string, salt: Buffer, length: number) => Promise<Buffer>;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scrypt(password, salt, 64);
  return `${salt.toString("base64url")}.${key.toString("base64url")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [salt, key] = stored.split(".");
  const expected = Buffer.from(key, "base64url");
  return timingSafeEqual(await scrypt(password, Buffer.from(salt, "base64url"), expected.length), expected);
}

/** Checked when the address is unknown, so a wrong email costs the same time as a wrong password. */
export const DECOY_HASH = `${"A".repeat(22)}.${"A".repeat(86)}`;

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const MAX_AGE = 30 * DAY;

/**
 * When a login ends: a week after the last visit, and never later than 30 days after
 * signing in. Longer is more convenient; shorter limits what a stolen cookie can do.
 */
export function sessionExpiry(signedInAt: number, lastSeenAt: number): number {
  return Math.min(lastSeenAt + 7 * DAY, signedInAt + MAX_AGE);
}

/** The part of Next's cookie store that is needed. */
export interface CookieJar {
  get(name: string): { value: string } | undefined;
  set(name: string, value: string, options: Record<string, unknown>): unknown;
}

const digest = (token: string) => createHash("sha256").update(token).digest("base64url");

const setCookie = (jar: CookieJar, value: string, maxAge: number) =>
  jar.set(SESSION_COOKIE, value, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  });

export function startSession(jar: CookieJar, userId: string) {
  const token = randomBytes(32).toString("base64url");
  const now = Date.now();
  transaction((data) => {
    data.sessions = data.sessions.filter((s) => sessionExpiry(s.signed_in_at, s.last_seen_at) > now);
    // Only the digest is stored, so reading the file does not hand anyone a session.
    data.sessions.push({ token: digest(token), user_id: userId, signed_in_at: now, last_seen_at: now });
  });
  setCookie(jar, token, MAX_AGE / 1000);
}

export function currentUser(jar: CookieJar | undefined): UserRow | null {
  const token = jar?.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const hash = digest(token);
  const data = read();
  const now = Date.now();
  const session = data.sessions.find((s) => s.token === hash);
  if (!session || sessionExpiry(session.signed_in_at, session.last_seen_at) <= now) return null;
  // Record the visit at most hourly, so reading a page does not rewrite the file each time.
  if (now - session.last_seen_at > HOUR) {
    transaction((d) => {
      const stored = d.sessions.find((s) => s.token === hash);
      if (stored) stored.last_seen_at = now;
    });
  }
  return data.users.find((u) => u.id === session.user_id) ?? null;
}

/** "others" keeps this login and ends the rest, for use after a password change. */
export function endSessions(jar: CookieJar, scope: "local" | "others") {
  const user = currentUser(jar);
  const hash = digest(jar.get(SESSION_COOKIE)?.value ?? "");
  if (user) {
    transaction((data) => {
      data.sessions = data.sessions.filter((s) =>
        scope === "others" ? s.user_id !== user.id || s.token === hash : s.token !== hash,
      );
    });
  }
  if (scope === "local") setCookie(jar, "", 0);
}
