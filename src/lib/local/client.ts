/**
 * Answers the part of the Supabase client this app uses from the built-in database,
 * so routes and pages are written once. The access rules of supabase/migrations are
 * repeated here, because there is no Postgres to enforce them.
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import {
  currentUser, DECOY_HASH, endSessions, hashPassword, startSession, verifyPassword, type CookieJar,
} from "./auth";
import { dataDir, read, transaction, type Data, type Row, type UserRow } from "./store";

interface DbError {
  message: string;
  code: string;
}
interface Result {
  data: any;
  error: DbError | null;
}

class Refused extends Error {
  constructor(
    message: string,
    public code: string,
  ) {
    super(message);
  }
}
const denied = () => new Refused("permission denied by row-level security", "42501");

const ownerColumn = (table: string) => (table === "profiles" ? "id" : "user_id");
const PUBLIC_READ = ["portfolio_templates"];
const SERVER_WRITES = ["portfolio_templates", "github_installations", "github_repositories", "rate_limits", "security_events"];
const EDITABLE: Record<string, string[]> = { profiles: ["username", "display_name"] };
const TOUCHED = ["profiles", "portfolios", "resume_files"];
const UNIQUE: Record<string, string[][]> = {
  profiles: [["id"], ["username"]],
  user_preferences: [["user_id"]],
  portfolios: [["user_id"]],
  published_portfolios: [["portfolio_id"], ["slug"]],
  github_installations: [["user_id", "installation_id"]],
  github_repositories: [["user_id", "repo_id"]],
};

const now = () => new Date().toISOString();

/** Column defaults from the schema. */
function defaults(table: string): Row {
  const id = randomUUID();
  const at = now();
  const all: Record<string, Row> = {
    profiles: { username: null, display_name: "", created_at: at, updated_at: at },
    user_preferences: { confirm_broad_changes: true, github_consent_at: null, allow_training: false },
    portfolios: {
      id, template_id: "minimal", experience: [], education: [], skills: [], certifications: [],
      achievements: [], styles: {}, version: 1, created_at: at, updated_at: at,
    },
    portfolio_revisions: { id, created_at: at },
    ai_edit_history: { id, status: "proposed", created_at: at },
    github_installations: { id, owned_by_user: false, status: "active", connected_at: at },
    github_repositories: {
      id, is_fork: false, description: "", pushed_at: null, analysis: null, analyzed_at: null, user_pinned: false,
    },
    resume_files: { id, storage_path: null, status: "uploaded", extraction: null, error: null, created_at: at, updated_at: at },
    published_portfolios: { is_public: true, published_at: at },
    security_events: { id, created_at: at },
  };
  return { ...all[table] };
}

const rowsOf = (data: Data, table: string) => (data.tables[table] ??= []);

function checkUnique(rows: Row[], table: string, row: Row, self?: Row) {
  for (const columns of UNIQUE[table] ?? []) {
    const clash = rows.some((other) => other !== self && columns.every((c) => row[c] != null && other[c] === row[c]));
    if (clash) throw new Refused(`duplicate key value violates unique constraint on ${table}`, "23505");
  }
}

interface Actor {
  admin: boolean;
  userId: () => string | null;
}

class Query implements PromiseLike<Result> {
  private action: "select" | "insert" | "update" | "upsert" | "delete" = "select";
  private values: Row[] = [];
  private conflict: string[] = [];
  private columns: string | null = null;
  private filters: ((row: Row) => boolean)[] = [];
  private sort?: { column: string; ascending: boolean };
  private from = 0;
  private to = Number.MAX_SAFE_INTEGER;
  private expect: "many" | "one" | "maybe" = "many";

  constructor(
    private table: string,
    private actor: Actor,
  ) {}

  select(columns = "*") {
    this.columns = columns;
    return this;
  }
  insert(values: Row | Row[]) {
    this.action = "insert";
    this.values = [values].flat();
    return this;
  }
  update(values: Row) {
    this.action = "update";
    this.values = [values];
    return this;
  }
  upsert(values: Row | Row[], options: { onConflict: string }) {
    this.action = "upsert";
    this.values = [values].flat();
    this.conflict = options.onConflict.split(",");
    return this;
  }
  delete() {
    this.action = "delete";
    return this;
  }
  eq(column: string, value: unknown) {
    this.filters.push((row) => row[column] === value);
    return this;
  }
  in(column: string, values: unknown[]) {
    this.filters.push((row) => values.includes(row[column]));
    return this;
  }
  order(column: string, options: { ascending?: boolean } = {}) {
    this.sort = { column, ascending: options.ascending ?? true };
    return this;
  }
  limit(count: number) {
    this.to = this.from + count - 1;
    return this;
  }
  range(from: number, to: number) {
    this.from = from;
    this.to = to;
    return this;
  }
  single() {
    this.expect = "one";
    return this;
  }
  maybeSingle() {
    this.expect = "maybe";
    return this;
  }
  /** Nothing to abort: there is no request. Callers use it on Supabase to get a fresh read. */
  abortSignal() {
    return this;
  }

  then<A = Result, B = never>(
    resolve?: ((value: Result) => A | PromiseLike<A>) | null,
    reject?: ((reason: unknown) => B | PromiseLike<B>) | null,
  ): PromiseLike<A | B> {
    return new Promise<Result>((done) => done(this.run())).then(resolve, reject);
  }

  private run(): Result {
    try {
      const rows =
        this.action === "select" ? this.matched(read()) : transaction((data) => this.write(data));
      return this.action !== "select" && this.columns === null ? { data: null, error: null } : this.shape(rows);
    } catch (error) {
      if (error instanceof Refused) return { data: null, error: { message: error.message, code: error.code } };
      throw error;
    }
  }

  private visible(row: Row) {
    if (this.actor.admin || PUBLIC_READ.includes(this.table)) return true;
    const userId = this.actor.userId();
    return userId !== null && row[ownerColumn(this.table)] === userId;
  }

  private matched(data: Data) {
    return rowsOf(data, this.table).filter((row) => this.visible(row) && this.filters.every((f) => f(row)));
  }

  private write(data: Data): Row[] {
    if (!this.actor.admin && SERVER_WRITES.includes(this.table)) throw denied();
    const rows = rowsOf(data, this.table);

    if (this.action === "delete") {
      const gone = this.matched(data);
      data.tables[this.table] = rows.filter((row) => !gone.includes(row));
      if (this.table === "github_installations") {
        data.tables.github_repositories = rowsOf(data, "github_repositories").filter(
          (repo) => !gone.some((i) => i.id === repo.installation_ref),
        );
      }
      return gone;
    }
    if (this.action === "update") return this.matched(data).map((row) => this.change(rows, row, this.values[0]));

    return this.values.map((value) => {
      const existing =
        this.action === "upsert" ? rows.find((row) => this.conflict.every((c) => row[c] === value[c])) : undefined;
      if (existing) {
        if (!this.visible(existing)) throw denied();
        return this.change(rows, existing, value);
      }
      const row = { ...defaults(this.table), ...structuredClone(value) };
      if (!this.actor.admin) {
        const userId = this.actor.userId();
        if (!userId || row[ownerColumn(this.table)] !== userId) throw denied();
        // Nothing can be attached to another person's portfolio.
        const parent = row.portfolio_id;
        if (parent && !rowsOf(data, "portfolios").some((p) => p.id === parent && p.user_id === userId)) throw denied();
      }
      checkUnique(rows, this.table, row);
      rows.push(row);
      return row;
    });
  }

  private change(rows: Row[], row: Row, values: Row): Row {
    if (!this.actor.admin) {
      const editable = EDITABLE[this.table];
      const owner = ownerColumn(this.table);
      if (editable && Object.keys(values).some((key) => !editable.includes(key))) throw denied();
      if (owner in values && values[owner] !== row[owner]) throw denied();
    }
    const next = { ...row, ...structuredClone(values) };
    if (TOUCHED.includes(this.table)) next.updated_at = now();
    checkUnique(rows, this.table, next, row);
    return Object.assign(row, next);
  }

  private shape(found: Row[]): Result {
    let rows = [...found];
    if (this.sort) {
      const { column, ascending } = this.sort;
      rows.sort((a, b) => (a[column] > b[column] ? 1 : a[column] < b[column] ? -1 : 0));
      // Reversing, rather than comparing backwards, puts the newest of two equal times first.
      if (!ascending) rows.reverse();
    }
    rows = rows.slice(this.from, this.to === Number.MAX_SAFE_INTEGER ? undefined : this.to + 1);
    const columns = this.columns && this.columns !== "*" ? this.columns.split(",").map((c) => c.trim()) : null;
    const picked = columns ? rows.map((row) => Object.fromEntries(columns.map((c) => [c, row[c] ?? null]))) : rows;

    if (this.expect === "many") return { data: picked, error: null };
    if (picked.length === 1) return { data: picked[0], error: null };
    if (!picked.length && this.expect === "maybe") return { data: null, error: null };
    return { data: null, error: { message: `expected one row, found ${picked.length}`, code: "PGRST116" } };
  }
}

/** Database functions from the migrations. */
function rpc(actor: Actor, name: string, args: Row): Result {
  if (name === "get_published_portfolio") {
    const row = rowsOf(read(), "published_portfolios").find((p) => p.slug === args.p_slug && p.is_public);
    return { data: row?.snapshot ?? null, error: null };
  }

  if (name === "save_portfolio_draft") {
    const userId = actor.userId();
    return transaction((data) => {
      const row = rowsOf(data, "portfolios").find(
        (p) => p.id === args.p_portfolio_id && p.user_id === userId && p.version === args.p_expected_version,
      );
      if (!row) return { data: null, error: { message: "version_conflict", code: "P0001" } };
      const doc = args.p_doc as Row;
      const { theme, profile, experience, education, skills, certifications, achievements, styles } = doc;
      Object.assign(row, {
        template_id: doc.templateId, theme, profile, experience, education, skills, certifications,
        achievements, styles, version: row.version + 1, updated_at: now(),
      });
      const keep = (table: string) => rowsOf(data, table).filter((r) => r.portfolio_id !== row.id);
      const base = { portfolio_id: row.id, user_id: userId };
      data.tables.portfolio_sections = [
        ...keep("portfolio_sections"),
        ...doc.sections.map((s: Row, position: number) => ({
          ...base, section_id: s.id, type: s.type, title: s.title, visible: s.visible, body: s.body, position,
        })),
      ];
      data.tables.portfolio_projects = [
        ...keep("portfolio_projects"),
        ...doc.projects.map((p: Row, position: number) => ({ ...base, project_id: p.id, data: p, position })),
      ];
      return { data: row.version, error: null };
    });
  }

  if (name === "check_rate_limit" && actor.admin) {
    return transaction((data) => {
      const time = Date.now();
      const limits = rowsOf(data, "rate_limits").filter((r) => time - r.window_start < 24 * 60 * 60 * 1000);
      let entry = limits.find((r) => r.key === args.p_key);
      if (!entry) limits.push((entry = { key: args.p_key, window_start: time, hits: 0 }));
      if (time - entry.window_start > args.p_window_seconds * 1000) Object.assign(entry, { window_start: time, hits: 0 });
      entry.hits += 1;
      data.tables.rate_limits = limits;
      return { data: entry.hits <= args.p_limit, error: null };
    });
  }

  return { data: null, error: { message: `unknown function ${name}`, code: "PGRST202" } };
}

const SEGMENT = /^[A-Za-z0-9][A-Za-z0-9._-]{0,120}$/;
const BUCKETS = ["resumes", "media", "portfolio-videos", "portfolio-models"];

/** Where a stored file lives, or null when the name could reach outside its bucket. */
export function filePath(bucket: string, name: string): string | null {
  const parts = name.split("/");
  if (!BUCKETS.includes(bucket) || !parts.every((part) => SEGMENT.test(part))) return null;
  return path.join(dataDir(), "files", bucket, ...parts);
}

function storage(actor: Actor, origin: string) {
  return {
    from(bucket: string) {
      // Object names start with the owner's id, which is what the storage policies check.
      const locate = (name: string) =>
        actor.admin || name.split("/")[0] === actor.userId() ? filePath(bucket, name) : null;
      return {
        async upload(name: string, bytes: Uint8Array, _options?: unknown) {
          const file = locate(name);
          if (!file) return { data: null, error: denied() };
          mkdirSync(path.dirname(file), { recursive: true });
          writeFileSync(file, bytes, { flag: "wx" });
          return { data: { path: name }, error: null };
        },
        async download(name: string) {
          const file = locate(name);
          try {
            if (file) return { data: new Blob([new Uint8Array(readFileSync(file))]), error: null };
          } catch (error) {
            if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
          }
          return { data: null, error: { message: "Object not found" } };
        },
        async remove(names: string[]) {
          for (const name of names) {
            const file = locate(name);
            if (file) rmSync(file, { force: true });
          }
          return { data: [], error: null };
        },
        async list(folder: string, { limit = 100, offset = 0 } = {}) {
          const directory = locate(folder);
          if (!directory) return { data: [], error: null };
          try {
            const entries = readdirSync(directory, { withFileTypes: true });
            return {
              data: entries.slice(offset, offset + limit).map((e) => ({ name: e.name, id: e.isDirectory() ? null : e.name })),
              error: null,
            };
          } catch (error) {
            if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
            return { data: [], error: null };
          }
        },
        getPublicUrl(name: string) {
          return { data: { publicUrl: `${origin}/files/${bucket}/${name}` } };
        },
      };
    },
  };
}

const publicUser = (user: UserRow) => ({ id: user.id, email: user.email, user_metadata: { full_name: user.full_name } });
const unsupported = { message: "Not available with the built-in database.", code: "unsupported" };
const signedOut = { message: "Auth session missing!", code: "session_not_found" };

function auth(actor: Actor, jar: CookieJar | undefined) {
  return {
    async getUser() {
      const user = currentUser(jar);
      return user ? { data: { user: publicUser(user) }, error: null } : { data: { user: null }, error: signedOut };
    },
    async signInWithPassword({ email, password }: { email: string; password: string }) {
      const user = read().users.find((u) => u.email === email.toLowerCase());
      const matches = await verifyPassword(password, user?.password ?? DECOY_HASH);
      if (!user || !matches || !jar) {
        return { data: { user: null }, error: { message: "Invalid login credentials", code: "invalid_credentials" } };
      }
      startSession(jar, user.id);
      return { data: { user: publicUser(user) }, error: null };
    },
    async updateUser({ password }: { password: string }) {
      const user = currentUser(jar);
      if (!user) return { data: { user: null }, error: signedOut };
      const hash = await hashPassword(password);
      transaction((data) => {
        const stored = data.users.find((u) => u.id === user.id);
        if (stored) stored.password = hash;
      });
      return { data: { user: publicUser(user) }, error: null };
    },
    async signOut(options: { scope?: "others" } = {}) {
      if (jar) endSessions(jar, options.scope ?? "local");
      return { error: null };
    },
    // These all depend on a mail server or an outside identity provider.
    resetPasswordForEmail: async () => ({ data: null, error: unsupported }),
    signInWithOAuth: async () => ({ data: { url: null }, error: unsupported }),
    exchangeCodeForSession: async () => ({ data: null, error: unsupported }),
    verifyOtp: async () => ({ data: null, error: unsupported }),
    admin: {
      async createUser(input: { email: string; password: string; user_metadata?: { full_name?: string } }) {
        if (!actor.admin) return { data: { user: null }, error: denied() };
        const password = await hashPassword(input.password);
        const email = input.email.toLowerCase();
        return transaction((data) => {
          if (data.users.some((u) => u.email === email)) {
            return { data: { user: null }, error: { message: "Email already registered", code: "email_exists" } };
          }
          const full_name = (input.user_metadata?.full_name ?? "").slice(0, 200);
          const user: UserRow = { id: randomUUID(), email, password, full_name, created_at: now() };
          data.users.push(user);
          rowsOf(data, "profiles").push({ ...defaults("profiles"), id: user.id, display_name: full_name });
          rowsOf(data, "user_preferences").push({ ...defaults("user_preferences"), user_id: user.id });
          return { data: { user: publicUser(user) }, error: null };
        });
      },
      async deleteUser(id: string) {
        if (!actor.admin) return { data: null, error: denied() };
        transaction((data) => {
          data.users = data.users.filter((u) => u.id !== id);
          data.sessions = data.sessions.filter((s) => s.user_id !== id);
          for (const [table, rows] of Object.entries(data.tables)) {
            data.tables[table] = rows.filter((row) => row[ownerColumn(table)] !== id);
          }
        });
        return { data: null, error: null };
      },
    },
  };
}

export function createLocalClient({ jar, admin = false, origin = "" }: { jar?: CookieJar; admin?: boolean; origin?: string }) {
  const actor: Actor = { admin, userId: () => currentUser(jar)?.id ?? null };
  return {
    from: (table: string) => new Query(table, actor),
    rpc: async (name: string, args: Row) => rpc(actor, name, args),
    storage: storage(actor, origin),
    auth: auth(actor, jar),
  } as unknown as SupabaseClient;
}
