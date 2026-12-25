import type { Metadata } from "next";
import Link from "next/link";
import { Button, EmptyState, Notice, PageHeader, Panel, Textarea } from "@/components/ui";
import { aiStatus } from "@/lib/ai/providers";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "AI Assistant" };

export default async function AssistantPage() {
  const { db, user } = await requireUser();
  const status = aiStatus();
  const { data: history } = await db
    .from("ai_edit_history")
    .select("id, instruction, summary, status, target, provider, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(30);

  return (
    <div className="mx-auto w-full max-w-5xl p-4 sm:p-8 [&>*]:max-w-3xl">
      <PageHeader title="AI Assistant" body="Ask for a change across your whole portfolio, or select one element in the editor first." />
      <Notice tone={status.provider === "http" || status.provider === "openai-compatible" ? "success" : "info"}>
        {status.detail}
        {!status.available && (
          <>
            {" "}
            You can still{" "}
            <Link href="/dashboard/editor?tab=content" className="underline">
              edit everything by hand
            </Link>
            .
          </>
        )}
      </Notice>

      <form action="/dashboard/editor" method="get" className="mt-6 space-y-2">
        <Textarea name="prompt" aria-label="What should change?" placeholder="Make my entire portfolio more minimal." required maxLength={1000} disabled={!status.available} />
        <Button type="submit" disabled={!status.available}>
          Continue in the editor
        </Button>
        <p className="text-sm text-muted">You will see the proposed change and choose whether to apply it.</p>
      </form>

      <h2 className="mb-3 mt-10 text-xl font-semibold">Edit history</h2>
      {history?.length ? (
        <Panel className="divide-y divide-line">
          {history.map((h) => (
            <div key={h.id} className="px-4 py-3">
              <p className="font-medium">{h.instruction}</p>
              <p className="text-sm text-muted">{h.summary}</p>
              <p className="mt-1 text-xs text-muted">
                {new Date(h.created_at).toLocaleString("en")} | {h.target ?? "whole page"} |{" "}
                {h.status === "proposed" ? "not decided" : h.status} | by {h.provider}
              </p>
            </div>
          ))}
        </Panel>
      ) : (
        <EmptyState title="No AI edits yet" body="Proposals you make will be listed here, whether you apply them or not." />
      )}
    </div>
  );
}
