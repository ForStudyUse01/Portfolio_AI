/**
 * Runs against the Supabase project in .env.local. It creates throwaway users
 * with @example.com addresses (no mail is delivered to them) and removes them,
 * their rows and their files afterwards.
 */
import { randomBytes, randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { removeUserFiles } from "@/lib/account";
import { buildPublicSnapshot } from "@/lib/portfolio/publish";
import { loadDraft, loadOrCreateDraft, loadPublished, publish, saveDraft, VersionConflict } from "@/lib/portfolio/repository";
import { samplePortfolio } from "@/lib/portfolio/sample";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";

const client = (key: string) => createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const address = () => `live-check-${randomUUID()}@example.com`;
const password = () => `${randomBytes(18).toString("base64url")}aA1!`;
const PDF = new TextEncoder().encode("%PDF-1.4\nlive check\n%%EOF");

interface Person {
  id: string;
  email: string;
  password: string;
  db: SupabaseClient;
}

describe.skipIf(!url || !anonKey || !serviceKey)("Supabase (real project)", () => {
  let admin: SupabaseClient;
  let anon: SupabaseClient;
  let alice: Person;
  let bob: Person;
  const created: string[] = [];
  const slug = `live-${randomBytes(6).toString("hex")}`;
  let portfolioId = "";
  let resumePath = "";

  async function person(name: string): Promise<Person> {
    const email = address();
    const pass = password();
    const made = await admin.auth.admin.createUser({
      email,
      password: pass,
      email_confirm: true,
      user_metadata: { full_name: name },
    });
    if (made.error) throw made.error;
    created.push(made.data.user.id);
    const db = client(anonKey);
    const signedIn = await db.auth.signInWithPassword({ email, password: pass });
    if (signedIn.error) throw signedIn.error;
    return { id: made.data.user.id, email, password: pass, db };
  }

  beforeAll(async () => {
    admin = client(serviceKey);
    anon = client(anonKey);
    alice = await person("Alice Check");
    bob = await person("Bob Check");
  });

  afterAll(async () => {
    for (const id of created) {
      await removeUserFiles(admin, id).catch(() => {});
      await admin.auth.admin.deleteUser(id).catch(() => {});
    }
  });

  describe("configuration", () => {
    let settings: { external: Record<string, boolean>; mailer_autoconfirm: boolean };
    beforeAll(async () => {
      settings = await (await fetch(`${url}/auth/v1/settings`, { headers: { apikey: anonKey } })).json();
    });

    it("requires email confirmation", () => {
      expect(settings.external.email).toBe(true);
      expect(settings.mailer_autoconfirm).toBe(false);
    });

    it("has Google sign-in switched on", () => {
      expect(settings.external.google).toBe(true);
    });

    it("has every migration applied", async () => {
      const templates = await anon.from("portfolio_templates").select("id, name").eq("id", "swiss").single();
      expect(templates.data?.name).toBe("Premium Editorial"); // 0003
      const lookup = await anon.rpc("get_published_portfolio", { p_slug: "no-such-address" });
      expect(lookup.error).toBeNull(); // 0004
    });
  });

  describe("email flows (the links, not their delivery)", () => {
    it("refuses sign-in until confirmed, then accepts the confirmation token", async () => {
      const email = address();
      const pass = password();
      const link = await admin.auth.admin.generateLink({ type: "signup", email, password: pass });
      expect(link.error).toBeNull();
      created.push(link.data.user!.id);

      const early = await client(anonKey).auth.signInWithPassword({ email, password: pass });
      expect(early.error?.code).toBe("email_not_confirmed");

      const verified = await client(anonKey).auth.verifyOtp({ type: "signup", token_hash: link.data.properties!.hashed_token });
      expect(verified.error).toBeNull();
      const later = await client(anonKey).auth.signInWithPassword({ email, password: pass });
      expect(later.error).toBeNull();
    });

    it("resets a password with a recovery token", async () => {
      const user = await person("Reset Check");
      const link = await admin.auth.admin.generateLink({ type: "recovery", email: user.email });
      const session = client(anonKey);
      const verified = await session.auth.verifyOtp({ type: "recovery", token_hash: link.data.properties!.hashed_token });
      expect(verified.error).toBeNull();
      const next = password();
      expect((await session.auth.updateUser({ password: next })).error).toBeNull();
      expect((await client(anonKey).auth.signInWithPassword({ email: user.email, password: user.password })).error).not.toBeNull();
      expect((await client(anonKey).auth.signInWithPassword({ email: user.email, password: next })).error).toBeNull();
    });
  });

  describe("drafts and Row Level Security", () => {
    it("creates a profile row for a new user", async () => {
      const { data } = await alice.db.from("profiles").select("id, display_name");
      expect(data).toEqual([{ id: alice.id, display_name: "Alice Check" }]);
    });

    it("saves a draft, reloads it and detects a stale version", async () => {
      const first = await loadOrCreateDraft(alice.db, alice.id, "Alice Check");
      portfolioId = first.portfolioId;
      const doc = samplePortfolio();
      doc.profile.email = "private@example.com";
      doc.profile.showEmail = false;
      doc.sections = doc.sections.map((s) => (s.type === "experience" ? { ...s, visible: false } : s));
      doc.projects[0] = { ...doc.projects[0], isPrivate: true, repoUrl: "https://github.com/example/private-repo" };
      doc.styles = { "hero.heading": { fontScale: 1.2 } };

      await saveDraft(alice.db, portfolioId, first.version, doc);
      const reloaded = await loadDraft(alice.db, alice.id);
      expect(reloaded?.doc.styles).toEqual(doc.styles);
      expect(reloaded?.doc.projects.map((p) => p.id)).toEqual(doc.projects.map((p) => p.id));
      await expect(saveDraft(alice.db, portfolioId, first.version, doc)).rejects.toBeInstanceOf(VersionConflict);
    });

    it("shows another user and anonymous visitors none of it", async () => {
      for (const table of ["portfolios", "portfolio_sections", "portfolio_projects", "portfolio_revisions", "ai_edit_history", "resume_files", "github_installations", "github_repositories", "user_preferences"]) {
        const asBob = await bob.db.from(table).select("*").eq("user_id", alice.id);
        expect(asBob.data ?? [], table).toEqual([]);
        expect((await anon.from(table).select("*").limit(1)).error, table).not.toBeNull();
      }
      expect((await bob.db.from("profiles").select("*").eq("id", alice.id)).data).toEqual([]);
    });

    it("does not let another user change or attach to it", async () => {
      await bob.db.from("portfolios").update({ profile: {} }).eq("id", portfolioId);
      const attach = await bob.db.from("portfolio_revisions").insert({ portfolio_id: portfolioId, user_id: bob.id, label: "x", doc: {} });
      expect(attach.error).not.toBeNull();
      await expect(saveDraft(bob.db, portfolioId, 2, samplePortfolio())).rejects.toThrow();
      expect((await loadDraft(alice.db, alice.id))?.doc.profile.name).toBe("Mira Okafor");
    });

    it("keeps server-only functions and tables from signed-in users", async () => {
      expect((await bob.db.rpc("check_rate_limit", { p_key: "x", p_limit: 1, p_window_seconds: 60 })).error).not.toBeNull();
      expect((await bob.db.from("security_events").select("*")).error).not.toBeNull();
      const forged = await bob.db.from("github_installations").insert({ user_id: bob.id, installation_id: 1, account_login: "x", account_type: "User", repository_selection: "all" });
      expect(forged.error).not.toBeNull();
      expect((await admin.rpc("check_rate_limit", { p_key: `live:${slug}`, p_limit: 1, p_window_seconds: 60 })).data).toBe(true);
    });
  });

  describe("publishing", () => {
    it("publishes a snapshot that anonymous visitors can open by address only", async () => {
      const draft = (await loadDraft(alice.db, alice.id))!;
      expect(await publish(alice.db, alice.id, draft, slug)).toEqual({ ok: true });
      const page = await loadPublished(anon, slug);
      expect(page).toEqual(buildPublicSnapshot(draft.doc));
      expect(page?.profile.email).toBe("");
      expect(page?.experience).toEqual([]);
      expect(JSON.stringify(page)).not.toContain("private-repo");
      expect((await anon.from("published_portfolios").select("slug")).error).not.toBeNull();
      expect((await bob.db.from("published_portfolios").select("slug").eq("slug", slug)).data).toEqual([]);
    });

    it("unpublishes and republishes", async () => {
      await alice.db.from("published_portfolios").update({ is_public: false }).eq("user_id", alice.id);
      expect(await loadPublished(anon, slug)).toBeNull();
      await alice.db.from("published_portfolios").update({ is_public: true }).eq("user_id", alice.id);
      expect(await loadPublished(anon, slug)).not.toBeNull();
    });
  });

  describe("storage", () => {
    it("keeps resumes private to their owner", async () => {
      resumePath = `${alice.id}/${randomUUID()}.pdf`;
      const bucket = (db: SupabaseClient) => db.storage.from("resumes");
      expect((await bucket(alice.db).upload(resumePath, PDF, { contentType: "application/pdf" })).error).toBeNull();
      expect((await bucket(alice.db).download(resumePath)).error).toBeNull();
      for (const other of [bob.db, anon]) {
        expect((await bucket(other).download(resumePath)).error).not.toBeNull();
        expect((await bucket(other).createSignedUrl(resumePath, 60)).error).not.toBeNull();
        expect((await bucket(other).list(alice.id)).data ?? []).toEqual([]);
      }
      expect((await fetch(bucket(anon).getPublicUrl(resumePath).data.publicUrl)).ok).toBe(false);
      expect((await bucket(bob.db).upload(`${alice.id}/intruder.pdf`, PDF, { contentType: "application/pdf" })).error).not.toBeNull();
    });

    it("refuses file types the bucket does not allow", async () => {
      const upload = await alice.db.storage.from("resumes").upload(`${alice.id}/page.html`, "<p>x</p>", { contentType: "text/html" });
      expect(upload.error).not.toBeNull();
    });
  });

  describe("account deletion", () => {
    it("removes files, rows, the public page and the login", async () => {
      await alice.db.storage.from("resumes").upload(`${alice.id}/nested/two.pdf`, PDF, { contentType: "application/pdf" });
      await removeUserFiles(admin, alice.id);
      expect((await admin.auth.admin.deleteUser(alice.id)).error).toBeNull();

      for (const table of ["portfolios", "portfolio_sections", "published_portfolios", "resume_files"]) {
        expect((await admin.from(table).select("user_id").eq("user_id", alice.id)).data, table).toEqual([]);
      }
      expect((await admin.storage.from("resumes").list(alice.id)).data).toEqual([]);
      expect(await loadPublished(anon, slug)).toBeNull();
      expect((await client(anonKey).auth.signInWithPassword({ email: alice.email, password: alice.password })).error).not.toBeNull();
    });
  });
});
