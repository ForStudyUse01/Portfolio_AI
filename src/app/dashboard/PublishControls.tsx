"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiBackend, type PublishInfo } from "@/components/editor/backend";
import { PublishDialog, ShareButtons } from "@/components/PublishDialog";
import { Button } from "@/components/ui";

export function PublishControls({ published, appUrl, suggestedSlug }: { published: PublishInfo | null; appUrl: string; suggestedSlug: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button onClick={() => setOpen(true)}>{published?.isPublic ? "Manage publishing" : "Publish"}</Button>
      {published?.isPublic && <ShareButtons url={`${appUrl}/u/${published.slug}`} />}
      {open && (
        <PublishDialog
          open={open}
          onOpenChange={setOpen}
          appUrl={appUrl}
          published={published}
          suggestedSlug={suggestedSlug}
          onPublish={async (slug) => {
            await apiBackend.publish(slug);
            router.refresh();
            setOpen(false);
          }}
          onVisibility={async (isPublic) => {
            await apiBackend.setVisibility(isPublic);
            router.refresh();
            setOpen(false);
          }}
        />
      )}
    </div>
  );
}
