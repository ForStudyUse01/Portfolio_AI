/**
 * Creates a few confirmed test logins in your Supabase project, and nothing
 * else: no portfolios, résumés or GitHub connections.
 *
 *   npm run seed:accounts
 *
 * Passwords are generated on the first run and kept in .env.seed.local, which
 * git ignores. Existing accounts are left as they are.
 */
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { createClient } from "@supabase/supabase-js";

const FILE = ".env.seed.local";
const EMAILS = ["seed.one@example.com", "seed.two@example.com", "seed.three@example.com"];

if (!existsSync(FILE)) {
  const lines = EMAILS.flatMap((email, i) => [
    `SEED_${i + 1}_EMAIL=${email}`,
    `SEED_${i + 1}_PASSWORD=${randomBytes(15).toString("base64url")}`,
  ]);
  writeFileSync(FILE, `# Test logins. Ignored by git: do not commit or share.\n${lines.join("\n")}\n`);
  console.log(`Wrote ${EMAILS.length} logins to ${FILE}.`);
}

const saved = parseEnv(readFileSync(FILE, "utf8"));
const accounts = EMAILS.map((_, i) => ({ email: saved[`SEED_${i + 1}_EMAIL`], password: saved[`SEED_${i + 1}_PASSWORD`] }));

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const { NEXT_PUBLIC_SUPABASE_URL: url, NEXT_PUBLIC_SUPABASE_ANON_KEY: anon, SUPABASE_SERVICE_ROLE_KEY: service } = process.env;

if (!url || !anon || !service) {
  console.error(
    "No accounts created: set NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY in .env.local, then run this again.",
  );
  process.exit(1);
}

const options = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(url, service, options);
console.log(`Supabase project: ${new URL(url).host}`);

for (const { email, password } of accounts) {
  if (!email || !password) throw new Error(`${FILE} is incomplete. Delete it and run this again.`);
  const { error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error && error.code !== "email_exists") {
    console.error(`${email}: not created (${error.message})`);
    process.exitCode = 1;
    continue;
  }
  // Report what is true: only a successful sign-in means the login works.
  const { error: refused } = await createClient(url, anon, options).auth.signInWithPassword({ email, password });
  if (refused) process.exitCode = 1;
  console.log(`${email}: ${error ? "already existed" : "created"}, ${refused ? `sign-in failed (${refused.message})` : "sign-in works"}`);
}
