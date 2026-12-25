import type { Metadata } from "next";
import Link from "next/link";
import { ScaledPreview } from "@/components/portfolio/ScaledPreview";
import { Button, Notice, PageHeader, Panel } from "@/components/ui";
import { buildPublicSnapshot, suggestSlug } from "@/lib/portfolio/publish";
import { requirePortfolio } from "@/lib/session";
import { siteUrl } from "@/lib/supabase/server";
import { PublishControls } from "../PublishControls";

export const metadata: Metadata = { title: "My Portfolio" };

export default async function MyPortfolio() {
  const { draft, published } = await requirePortfolio();
  const appUrl = await siteUrl();
  const stale = published && Date.parse(draft.updatedAt) > Date.parse(published.publishedAt) + 2000;
  const snapshot = buildPublicSnapshot(draft.doc);

  return (
    <div className="mx-auto w-full max-w-5xl p-4 sm:p-8">
      <PageHeader title="My Portfolio" body="This is exactly what a visitor would receive if you published now." />
      <div className="space-y-4">
        {published?.isPublic ? (
          <Notice tone="success">
            Public at <span className="break-all font-medium">{`${appUrl}/u/${published.slug}`}</span>
          </Notice>
        ) : (
          <Notice>{published ? "Your portfolio is private. Publish again to make it visible." : "Not published yet. Only you can see it."}</Notice>
        )}
        {stale && published.isPublic && <Notice tone="warning">Your draft has changes that visitors cannot see yet. Publish to update the page.</Notice>}
        <div className="flex flex-wrap gap-2">
          <PublishControls published={published} appUrl={appUrl} suggestedSlug={suggestSlug(draft.doc.profile.name)} />
          <Button asChild variant="secondary">
            <Link href="/dashboard/editor?tab=content">Edit details</Link>
          </Button>
          <Button asChild variant="secondary">
            <Link href="/preview" target="_blank">
              Open full preview
            </Link>
          </Button>
        </div>
        <Panel className="overflow-hidden">
          <ScaledPreview doc={snapshot} height={640} label="Visitor view of your portfolio" />
        </Panel>
      </div>
    </div>
  );
}
