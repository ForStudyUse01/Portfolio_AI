import type { Metadata } from "next";
import { Editor } from "@/components/editor/Editor";
import { editorAiNote, requirePortfolio } from "@/lib/session";
import { siteUrl } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Edit Portfolio" };

export default async function EditorPage({ searchParams }: { searchParams: Promise<{ prompt?: string; tab?: string }> }) {
  const { db, user, draft, published } = await requirePortfolio();
  const appUrl = await siteUrl();
  const { prompt, tab } = await searchParams;
  const { data: preferences } = await db.from("user_preferences").select("confirm_broad_changes").eq("user_id", user.id).maybeSingle();

  return (
    <div className="flex h-[calc(100dvh-3.5rem)] min-h-0 flex-col lg:h-screen">
      <h1 className="sr-only">Edit portfolio</h1>
      <Editor
        initialDoc={draft.doc}
        initialVersion={draft.version}
        published={published}
        appUrl={appUrl}
        aiNote={editorAiNote()}
        confirmBroad={preferences?.confirm_broad_changes ?? true}
        initialInstruction={prompt?.slice(0, 1000)}
        initialTab={tab === "content" ? "content" : undefined}
      />
    </div>
  );
}
