/** The built-in database, driven by the same repository code the app uses. */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it, vi } from "vitest";
import { sessionExpiry, type CookieJar } from "@/lib/local/auth";
import { createLocalClient, filePath } from "@/lib/local/client";
import { loadOrCreateDraft, loadPublished, publish, saveDraft, VersionConflict } from "@/lib/portfolio/repository";

const directory = vi.hoisted(() => ({ path: "" }));
directory.path = mkdtempSync(path.join(tmpdir(), "local-db-"));
process.env.LOCAL_DATA_DIR = directory.path;
afterAll(() => rmSync(directory.path, { recursive: true, force: true }));

function browser() {
  const cookies = new Map<string, string>();
  const jar: CookieJar = {
    get: (name) => (cookies.has(name) ? { value: cookies.get(name)! } : undefined),
    set: (name, value) => (value ? cookies.set(name, value) : cookies.delete(name)),
  };
  return createLocalClient({ jar, origin: "http://app.test" });
}
const admin = createLocalClient({ admin: true });

async function member(email: string) {
  const db = browser();
  const created = await admin.auth.admin.createUser({ email, password: "correct horse", user_metadata: { full_name: "Test Person" } });
  expect(created.error).toBeNull();
  const signedIn = await db.auth.signInWithPassword({ email, password: "correct horse" });
  expect(signedIn.error).toBeNull();
  return { db, id: signedIn.data.user!.id };
}

describe("built-in database", () => {
  it("signs up, logs in and out, and refuses a wrong password or a second account", async () => {
    const { db } = await member("Ada@example.com");
    expect((await db.auth.getUser()).data.user?.email).toBe("ada@example.com");

    const again = await admin.auth.admin.createUser({ email: "ada@example.com", password: "another one here" });
    expect(again.error?.code).toBe("email_exists");
    for (const email of ["ada@example.com", "nobody@example.com"]) {
      expect((await browser().auth.signInWithPassword({ email, password: "wrong" })).error?.code).toBe("invalid_credentials");
    }

    await db.auth.signOut();
    expect((await db.auth.getUser()).data.user).toBeNull();
  });

  it("saves a portfolio and shares it by address", async () => {
    const { db, id } = await member("grace@example.com");
    const draft = await loadOrCreateDraft(db, id, "Grace Hopper");
    expect(draft.doc.profile.name).toBe("Grace Hopper");

    const version = await saveDraft(db, draft.portfolioId, draft.version, draft.doc);
    expect(version).toBe(draft.version + 1);
    await expect(saveDraft(db, draft.portfolioId, draft.version, draft.doc)).rejects.toBeInstanceOf(VersionConflict);

    expect(await publish(db, id, draft, "grace-hopper")).toEqual({ ok: true });
    expect((await loadPublished(createLocalClient({}), "grace-hopper"))?.profile.name).toBe("Grace Hopper");
    expect(await loadPublished(createLocalClient({}), "somebody-else")).toBeNull();

    const other = await member("alan@example.com");
    const theirs = await loadOrCreateDraft(other.db, other.id, "Alan");
    expect(await publish(other.db, other.id, theirs, "grace-hopper")).toEqual({ ok: false, reason: "That address is already taken." });
  });

  it("keeps each person out of everyone else's data", async () => {
    const owner = await member("owner@example.com");
    const intruder = await member("intruder@example.com");
    const draft = await loadOrCreateDraft(owner.db, owner.id, "Owner");
    const image = `${owner.id}/photo.png`;
    await owner.db.storage.from("media").upload(image, new Uint8Array([1]));

    expect((await intruder.db.from("portfolios").select("*")).data).toEqual([]);
    await intruder.db.from("portfolios").update({ profile: {} }).eq("id", draft.portfolioId);
    await intruder.db.from("portfolios").delete().eq("id", draft.portfolioId);
    expect((await owner.db.from("portfolios").select("*").single()).data.profile.name).toBe("Owner");
    const forged = await intruder.db.from("portfolio_revisions").insert({ user_id: intruder.id, portfolio_id: draft.portfolioId, doc: {} });
    expect(forged.error?.code).toBe("42501");
    expect((await intruder.db.storage.from("media").upload(image, new Uint8Array([2]))).error).not.toBeNull();
    expect((await intruder.db.from("rate_limits").insert({ key: "x" })).error?.code).toBe("42501");
    expect(filePath("media", `${owner.id}/../../database.json`)).toBeNull();
  });

  it("deletes an account with everything it owned", async () => {
    const { db, id } = await member("leaving@example.com");
    await loadOrCreateDraft(db, id, "Leaving");
    await admin.auth.admin.deleteUser(id);
    expect((await db.auth.getUser()).data.user).toBeNull();
    expect((await admin.from("portfolios").select("*").eq("user_id", id)).data).toEqual([]);
    expect((await admin.from("profiles").select("*").eq("id", id)).data).toEqual([]);
  });

  it("ends a session after a week away, or 30 days in all", () => {
    const day = 24 * 60 * 60 * 1000;
    expect(sessionExpiry(0, 0)).toBe(7 * day);
    expect(sessionExpiry(0, 29 * day)).toBe(30 * day);
  });
});
