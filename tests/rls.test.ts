/**
 * Applies the real migrations to an in-process Postgres and checks Row Level
 * Security as each role. The `auth` and `storage` schemas that Supabase provides
 * are stubbed with the same shapes.
 *
 * Note for security scanners: `pg.exec` below is PGlite's multi-statement SQL
 * runner on an in-memory database. No shell or child process is involved, and
 * every input is a constant or a migration file from this repository.
 */
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { buildPublicSnapshot } from "@/lib/portfolio/publish";
import { samplePortfolio } from "@/lib/portfolio/sample";
import { TEMPLATE_NAMES } from "@/lib/portfolio/names";
import { TEMPLATE_IDS } from "@/lib/portfolio/schema";

const ALICE = "00000000-0000-4000-8000-00000000000a";
const BOB = "00000000-0000-4000-8000-00000000000b";

const SUPABASE_STUB = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key, raw_user_meta_data jsonb);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
  alter table storage.objects enable row level security;
  create function storage.foldername(name text) returns text[] language sql immutable as
    $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
  grant usage on schema public, auth, storage to anon, authenticated, service_role;
  grant all on storage.objects to anon, authenticated, service_role;
  -- Supabase grants broadly by default; the migrations must take that back.
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
`;

let pg: PGlite;
let alicePortfolio: string;

async function as<T = Record<string, unknown>>(role: "anon" | "authenticated" | "service_role", user: string, sql: string, params: unknown[] = []) {
  await pg.query("select set_config('request.jwt.claim.sub', $1, false)", [user]);
  await pg.query(`set role ${role}`);
  try {
    return (await pg.query<T>(sql, params)).rows;
  } finally {
    await pg.query("reset role");
  }
}
const alice = <T = Record<string, unknown>>(sql: string, params?: unknown[]) => as<T>("authenticated", ALICE, sql, params);
const bob = <T = Record<string, unknown>>(sql: string, params?: unknown[]) => as<T>("authenticated", BOB, sql, params);
const anon = <T = Record<string, unknown>>(sql: string, params?: unknown[]) => as<T>("anon", "", sql, params);

beforeAll(async () => {
  pg = new PGlite();
  await pg.exec(SUPABASE_STUB);
  for (const file of ["0001_schema.sql", "0002_storage.sql", "0003_template_names.sql", "0004_public_lookup_by_address.sql", "0005_ten_more_templates.sql", "0006_studio_templates.sql", "0007_portfolio_videos.sql", "0008_collection_templates.sql", "0009_portfolio_models.sql"]) {
    await pg.exec(readFileSync(new URL(`../supabase/migrations/${file}`, import.meta.url), "utf8"));
  }
  await pg.query("insert into auth.users (id, raw_user_meta_data) values ($1, $2), ($3, null)", [ALICE, { full_name: "Alice" }, BOB]);

  const doc = samplePortfolio();
  [{ id: alicePortfolio }] = await alice<{ id: string }>(
    "insert into portfolios (user_id, theme, profile) values ($1, $2, $3) returning id",
    [ALICE, doc.theme, doc.profile],
  );
  await alice("select save_portfolio_draft($1, 1, $2)", [alicePortfolio, doc]);
  await alice("insert into published_portfolios (portfolio_id, user_id, slug, snapshot) values ($1, $2, 'alice', $3)", [
    alicePortfolio,
    ALICE,
    buildPublicSnapshot(doc),
  ]);
  await alice("insert into resume_files (user_id, file_name, mime_type, size_bytes) values ($1, 'cv.pdf', 'application/pdf', 10)", [ALICE]);
  await as("service_role", "", "insert into github_installations (user_id, installation_id, account_login, account_type, repository_selection) values ($1, 5, 'alice', 'User', 'all')", [ALICE]);
});

const PRIVATE_TABLES = [
  "profiles", "user_preferences", "portfolios", "portfolio_sections", "portfolio_projects", "portfolio_revisions",
  "ai_edit_history", "github_installations", "github_repositories", "resume_files", "rate_limits", "security_events",
];

describe("Row Level Security", () => {
  it("is enabled on every table", async () => {
    const { rows } = await pg.query("select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity");
    expect(rows).toEqual([]);
  });

  it("lists every template the app offers, so each one can be saved", async () => {
    const { rows } = await pg.query<{ id: string; name: string }>("select id, name from portfolio_templates order by position");
    expect(rows).toEqual(TEMPLATE_IDS.map((id) => ({ id, name: TEMPLATE_NAMES[id] })));
  });

  it("creates a profile and preferences for new users, with training off", async () => {
    expect(await alice("select display_name from profiles")).toEqual([{ display_name: "Alice" }]);
    expect(await alice("select allow_training from user_preferences")).toEqual([{ allow_training: false }]);
  });

  it("saves drafts atomically and detects conflicting versions", async () => {
    expect((await alice("select * from portfolio_sections")).length).toBeGreaterThan(5);
    expect(await alice("select count(*)::int as n from portfolio_projects")).toEqual([{ n: 2 }]);
    await expect(alice("select save_portfolio_draft($1, 1, $2)", [alicePortfolio, samplePortfolio()])).rejects.toThrow("version_conflict");
  });

  it("anonymous visitors cannot query private tables", async () => {
    for (const table of PRIVATE_TABLES) {
      await expect(anon(`select * from ${table}`), table).rejects.toThrow(/permission denied/);
    }
  });

  it("anonymous visitors fetch one snapshot by address, cannot list them, and cannot write", async () => {
    const [{ doc }] = await anon<{ doc: { profile: { name: string } } }>("select get_published_portfolio('alice') as doc");
    expect(doc.profile.name).toBe("Mira Okafor");
    expect(await anon("select get_published_portfolio('nobody') as doc")).toEqual([{ doc: null }]);
    await expect(anon("select slug from published_portfolios")).rejects.toThrow(/permission denied/);
    expect(await bob("select * from published_portfolios")).toEqual([]);
    await expect(anon("update published_portfolios set is_public = false")).rejects.toThrow(/permission denied/);
    await expect(anon("select check_rate_limit('x', 1, 60)")).rejects.toThrow(/permission denied/);
    await expect(anon("select save_portfolio_draft($1, 1, $2)", [alicePortfolio, {}])).rejects.toThrow(/permission denied/);
  });

  it("one user cannot read another user's rows", async () => {
    for (const table of ["portfolios", "portfolio_sections", "portfolio_projects", "resume_files", "published_portfolios", "github_installations"]) {
      expect(await bob(`select * from ${table}`), table).toEqual([]);
    }
    expect(await bob("select id from profiles")).toEqual([{ id: BOB }]);
  });

  it("one user cannot change or attach to another user's data", async () => {
    await bob("update portfolios set profile = '{}'");
    await bob("delete from published_portfolios");
    expect((await alice("select * from published_portfolios")).length).toBe(1);
    expect((await alice<{ profile: { name: string } }>("select profile from portfolios"))[0].profile.name).toBe("Mira Okafor");

    await expect(bob("insert into portfolio_revisions (portfolio_id, user_id, label, doc) values ($1, $2, 'x', '{}')", [alicePortfolio, BOB])).rejects.toThrow(/foreign key/);
    await expect(bob("insert into portfolio_revisions (portfolio_id, user_id, label, doc) values ($1, $2, 'x', '{}')", [alicePortfolio, ALICE])).rejects.toThrow(/row-level security/);
    await expect(bob("select save_portfolio_draft($1, 2, $2)", [alicePortfolio, samplePortfolio()])).rejects.toThrow("version_conflict");
  });

  it("users cannot forge GitHub installations or reach server-only functions", async () => {
    await expect(
      bob("insert into github_installations (user_id, installation_id, account_login, account_type, repository_selection) values ($1, 5, 'alice', 'User', 'all')", [BOB]),
    ).rejects.toThrow(/permission denied/);
    await expect(bob("select check_rate_limit('x', 1, 60)")).rejects.toThrow(/permission denied/);
    await expect(bob("update user_preferences set user_id = $1", [ALICE])).rejects.toThrow(/row-level security/);
  });

  it("unpublishing hides the page", async () => {
    await alice("update published_portfolios set is_public = false");
    expect(await anon("select get_published_portfolio('alice') as doc")).toEqual([{ doc: null }]);
    await alice("update published_portfolios set is_public = true");
    expect(await anon("select get_published_portfolio('alice') is not null as back")).toEqual([{ back: true }]);
  });

  it("keeps resume files private to their owner", async () => {
    await alice("insert into storage.objects (bucket_id, name) values ('resumes', $1)", [`${ALICE}/cv.pdf`]);
    expect(await bob("select * from storage.objects")).toEqual([]);
    expect(await anon("select * from storage.objects")).toEqual([]);
    await expect(bob("insert into storage.objects (bucket_id, name) values ('resumes', $1)", [`${ALICE}/x.pdf`])).rejects.toThrow(/row-level security/);
    const { rows } = await pg.query("select public from storage.buckets where id = 'resumes'");
    expect(rows).toEqual([{ public: false }]);
  });

  it("rate limits across callers on the server", async () => {
    const hit = () => as<{ ok: boolean }>("service_role", "", "select check_rate_limit('k', 2, 60) as ok");
    expect([(await hit())[0].ok, (await hit())[0].ok, (await hit())[0].ok]).toEqual([true, true, false]);
  });

  it("deleting the auth user removes everything they owned", async () => {
    await pg.query("delete from auth.users where id = $1", [ALICE]);
    for (const table of ["portfolios", "portfolio_sections", "published_portfolios", "resume_files", "github_installations"]) {
      const { rows } = await pg.query(`select count(*)::int as n from ${table}`);
      expect(rows, table).toEqual([{ n: 0 }]);
    }
  });
});
