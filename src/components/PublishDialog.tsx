"use client";

import { Copy, ExternalLink, Share2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button, Dialog, Field, Input, Notice } from "@/components/ui";
import { message } from "@/lib/client";
import { slugProblem } from "@/lib/portfolio/publish";
import type { PublishInfo } from "./editor/backend";

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success("Link copied");
  } catch {
    toast.error("Copying is blocked in this browser. Select the link and copy it.");
  }
}

export function ShareButtons({ url }: { url: string }) {
  return (
    <div className="flex flex-wrap gap-2">
      <Button variant="secondary" size="sm" onClick={() => copyText(url)}>
        <Copy /> Copy link
      </Button>
      <Button
        variant="secondary"
        size="sm"
        onClick={async () => {
          if (!navigator.share) return copyText(url);
          try {
            await navigator.share({ title: "My portfolio", url });
          } catch {
            // The user closed the share sheet.
          }
        }}
      >
        <Share2 /> Share
      </Button>
      <Button asChild variant="secondary" size="sm">
        <a href={url} target="_blank" rel="noopener">
          <ExternalLink /> Open
        </a>
      </Button>
    </div>
  );
}

export function PublishDialog({
  open,
  onOpenChange,
  appUrl,
  published,
  suggestedSlug,
  onPublish,
  onVisibility,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  appUrl: string;
  published: PublishInfo | null;
  suggestedSlug: string;
  onPublish: (slug: string) => Promise<void>;
  onVisibility: (isPublic: boolean) => Promise<void>;
}) {
  const [slug, setSlug] = useState(published?.slug ?? suggestedSlug);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const problem = slug ? slugProblem(slug) : null;
  const live = published?.isPublic;
  const url = published ? `${appUrl}/u/${published.slug}` : "";

  const run = async (work: () => Promise<void>, done: string) => {
    setBusy(true);
    setError(null);
    try {
      await work();
      toast.success(done);
    } catch (cause) {
      setError(message(cause));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Publish your portfolio" description="Anyone with the link can read it without an account. Hidden sections and contact details stay private.">
      <div className="space-y-4">
        {live && (
          <Notice tone="success">
            Live at <span className="break-all font-medium">{url}</span>
          </Notice>
        )}
        {published && !live && <Notice tone="warning">Your portfolio is private right now.</Notice>}
        {live && <ShareButtons url={url} />}
        <Field label="Public address" hint={`${appUrl}/u/${slug || "your-name"}`} error={problem ?? undefined}>
          <Input value={slug} maxLength={30} onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/\s+/g, "-"))} />
        </Field>
        {error && <Notice tone="danger">{error}</Notice>}
        <div className="flex flex-wrap justify-end gap-2">
          {live && (
            <Button variant="secondary" disabled={busy} onClick={() => run(() => onVisibility(false), "Unpublished")}>
              Unpublish
            </Button>
          )}
          <Button loading={busy} disabled={!slug || !!problem} onClick={() => run(() => onPublish(slug), live ? "Changes published" : "Published")}>
            {live ? "Publish changes" : "Publish"}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
