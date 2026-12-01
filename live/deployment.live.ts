/**
 * Anonymous smoke test of a running deployment (or `npm run cf:preview`).
 * Set LIVE_APP_URL. Expects the database to be connected.
 */
import { describe, expect, it } from "vitest";

const base = (process.env.LIVE_APP_URL ?? "").replace(/\/$/, "");
const get = (path: string, init?: RequestInit) => fetch(`${base}${path}`, { redirect: "manual", ...init });

describe.skipIf(!base)("deployed site", () => {
  it("serves the landing page and templates with security headers", async () => {
    for (const path of ["/", "/templates"]) {
      const page = await get(path);
      expect(page.status, path).toBe(200);
      expect(page.headers.get("content-security-policy")).toContain("frame-ancestors 'none'");
      expect(page.headers.get("content-security-policy")).toContain("'nonce-");
      expect(page.headers.get("x-content-type-options")).toBe("nosniff");
      if (base.startsWith("https")) expect(page.headers.get("strict-transport-security")).toBeTruthy();
    }
  });

  it("serves the 3D model", async () => {
    expect((await get("/assets/3d/classic_laptop/classic_laptop_1k.gltf")).status).toBe(200);
  });

  it("sends signed-out visitors to the login page", async () => {
    const page = await get("/dashboard");
    expect(page.status).toBe(307);
    expect(page.headers.get("location")).toContain("/login");
  });

  it("rejects anonymous and cross-site API calls", async () => {
    expect((await get("/api/portfolio")).status).toBe(401);
    const forged = await get("/api/portfolio/publish", {
      method: "POST",
      headers: { origin: "https://attacker.example", "content-type": "application/json" },
      body: "{}",
    });
    expect(forged.status).toBe(403);
    const hook = await get("/api/github/webhook", { method: "POST", headers: { "x-hub-signature-256": "sha256=00" }, body: "{}" });
    expect(hook.status).toBe(401);
  });

  it("has no development pages and no portfolio at an unused address", async () => {
    expect((await get("/dev/editor")).status).toBe(404);
    expect((await get("/u/no-such-address-here")).status).toBe(404);
  });
});
