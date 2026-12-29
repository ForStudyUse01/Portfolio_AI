import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { removeUserFiles } from "@/lib/account";
import { revokeUserToken } from "@/lib/github/app";

/** A small stand-in for Storage: lists one level at a time, folders have no id. */
function fakeStorage(files: Record<string, string[]>) {
  const bucket = (name: string) => ({
    list: async (folder: string, { limit, offset }: { limit: number; offset: number }) => {
      const entries = new Map<string, { name: string; id: string | null }>();
      for (const path of files[name]) {
        if (!path.startsWith(`${folder}/`)) continue;
        const [head, ...rest] = path.slice(folder.length + 1).split("/");
        entries.set(head, { name: head, id: rest.length ? null : path });
      }
      return { data: [...entries.values()].slice(offset, offset + limit), error: null };
    },
    remove: async (paths: string[]) => {
      files[name] = files[name].filter((f) => !paths.includes(f));
      return { error: null };
    },
  });
  return { storage: { from: bucket } } as unknown as SupabaseClient;
}

describe("account deletion", () => {
  it("removes nested and paginated files and nobody else's", async () => {
    const files = {
      resumes: ["u1/a.pdf", "u1/deep/er/b.pdf", "u2/keep.pdf"],
      "portfolio-models": ["u1/object.glb", "u2/keep.glb"],
      "portfolio-videos": ["u1/demo.mp4", "u2/keep.webm"],
      media: Array.from({ length: 230 }, (_, i) => `u1/${i}.png`),
    };
    await removeUserFiles(fakeStorage(files), "u1");
    expect(files).toEqual({ resumes: ["u2/keep.pdf"], media: [], "portfolio-videos": ["u2/keep.webm"], "portfolio-models": ["u2/keep.glb"] });
  });
});

describe("GitHub user token", () => {
  it("is revoked with the app's own credentials", async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () => new Response(null, { status: 204 }));
    expect(await revokeUserToken({ clientId: "id1", clientSecret: "s" }, "token-under-test", fetchImpl)).toBe(true);
    const [url, init] = fetchImpl.mock.calls[0];
    expect(String(url)).toBe("https://api.github.com/applications/id1/token");
    expect(init?.method).toBe("DELETE");
    expect(JSON.parse(String(init?.body))).toEqual({ access_token: "token-under-test" });
  });
});
