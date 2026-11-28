import { z } from "zod";
import { authedRoute } from "@/lib/api";
import { callGitHub } from "@/lib/github/route-errors";
import { disconnectAll } from "@/lib/github/service";

export const POST = authedRoute(
  { body: z.object({}), limit: { name: "github-disconnect", max: 10, windowSeconds: 600 } },
  async ({ user }) => {
    await callGitHub(() => disconnectAll(user.id));
    return { ok: true };
  },
);
