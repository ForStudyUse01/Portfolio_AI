import { Check, Circle } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ScaledPreview } from "@/components/portfolio/ScaledPreview";
import { TEMPLATE_NAMES } from "@/lib/portfolio/names";
import { Button, PageHeader, Panel } from "@/components/ui";
import { completionChecklist } from "@/lib/portfolio/defaults";
import { requirePortfolio } from "@/lib/session";
import { siteUrl } from "@/lib/supabase/server";
import { PublishControls } from "./PublishControls";
import { suggestSlug } from "@/lib/portfolio/publish";

export const metadata: Metadata = { title: "Overview" };

export default async function Overview() {
  const { db, user, draft, published } = await requirePortfolio();
  const appUrl = await siteUrl();
  const [installations, resume] = await Promise.all([
    db.from("github_installations").select("account_login, status").eq("user_id", user.id),
    db.from("resume_files").select("status, file_name").eq("user_id", user.id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
  ]);

  const checklist = completionChecklist(draft.doc);
  const percent = Math.round((checklist.filter((c) => c.done).length / checklist.length) * 100);
  const active = installations.data?.filter((i) => i.status === "active") ?? [];
  const resumeStatus = {
    uploaded: "Uploaded, not processed",
    processing: "Processing",
    review: "Waiting for your review",
    applied: "Applied to your portfolio",
    failed: "Processing failed",
  } as Record<string, string>;

  const rows: [string, string, string, string][] = [
    ["Visibility", published?.isPublic ? `Public at /u/${published.slug}` : published ? "Private" : "Not published", "/dashboard/portfolio", "Details"],
    ["Last updated", new Date(draft.updatedAt).toLocaleDateString("en", { dateStyle: "medium" }), "/dashboard/editor", "Edit"],
    ["GitHub", active.length ? `Connected: ${active.map((i) => i.account_login).join(", ")}` : installations.data?.length ? "Needs reconnecting" : "Not connected", "/dashboard/github", "Open"],
    ["Resume", resume.data ? resumeStatus[resume.data.status] : "None uploaded", "/dashboard/resume", "Open"],
    ["Template", TEMPLATE_NAMES[draft.doc.templateId], "/dashboard/templates", "Change template"],
  ];

  return (
    <div className="mx-auto w-full max-w-5xl p-4 sm:p-8">
      <PageHeader
        title={draft.doc.profile.name ? `Hello, ${draft.doc.profile.name.split(" ")[0]}` : "Your portfolio"}
        actions={<PublishControls published={published} appUrl={appUrl} suggestedSlug={suggestSlug(draft.doc.profile.name)} />}
      />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Panel className="overflow-hidden">
          <ScaledPreview doc={draft.doc} height={540} label="Current portfolio preview" />
          <div className="flex flex-wrap gap-2 border-t border-line p-3">
            <Button asChild>
              <Link href="/dashboard/editor">Edit portfolio</Link>
            </Button>
            <Button asChild variant="secondary">
              <Link href="/preview" target="_blank">
                Preview as a visitor
              </Link>
            </Button>
          </div>
        </Panel>
        <div className="space-y-6">
          <Panel className="p-4">
            <div className="flex items-baseline justify-between">
              <h2 className="text-lg font-semibold">Completion</h2>
              <span className="title-type text-title">{percent}%</span>
            </div>
            <div className="mt-2 h-1.5 bg-sunken" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label="Portfolio completion">
              <div className="h-full bg-cobalt" style={{ width: `${percent}%` }} />
            </div>
            <ul className="mt-3 space-y-1.5 text-sm">
              {checklist.map((item) => (
                <li key={item.label} className="flex items-center gap-2">
                  {item.done ? <Check className="size-4 text-success" aria-label="Done" /> : <Circle className="size-4 text-line-strong" aria-label="To do" />}
                  {item.done ? (
                    <span className="text-muted">{item.label}</span>
                  ) : (
                    <Link href={item.href} className="underline">
                      {item.label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </Panel>
          <Panel className="divide-y divide-line">
            {rows.map(([label, value, href, action]) => (
              <div key={label} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                <div className="min-w-0">
                  <p className="text-muted">{label}</p>
                  <p className="truncate font-medium">{value}</p>
                </div>
                <Link href={href} className="shrink-0 text-cobalt underline">
                  {action}
                </Link>
              </div>
            ))}
          </Panel>
        </div>
      </div>
    </div>
  );
}
