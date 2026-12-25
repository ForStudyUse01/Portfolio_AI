"use client";

import Link from "next/link";
import { useState } from "react";
import { PortfolioView, TEMPLATES } from "@/components/portfolio/PortfolioView";
import { ScaledPreview } from "@/components/portfolio/ScaledPreview";
import { Button, Dialog } from "@/components/ui";
import { isStaticPreview } from "@/lib/preview";
import { samplePortfolio } from "@/lib/portfolio/sample";
import { TEMPLATE_IDS, type TemplateId } from "@/lib/portfolio/schema";

export function TemplateList() {
  const [open, setOpen] = useState<TemplateId | null>(null);
  return (
    <>
      <div className="mt-10 grid grid-cols-1 gap-12 md:grid-cols-2">
        {TEMPLATE_IDS.map((id) => (
          <article key={id} id={id} className="rise-on-view">
            <ScaledPreview
              doc={samplePortfolio(id)}
              height={340}
              label={`${TEMPLATES[id].name} preview`}
              className="rounded-panel border border-line-strong"
            />
            <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold">{TEMPLATES[id].name}</h2>
                <p className="text-sm text-muted">{TEMPLATES[id].description}</p>
              </div>
              <div className="flex gap-2">
                <Button variant="secondary" size="sm" onClick={() => setOpen(id)}>
                  Preview
                </Button>
                <Button asChild variant="secondary" size="sm">
                  <Link href={`/templates/${id}`}>Full page</Link>
                </Button>
                {!isStaticPreview && (
                  <Button asChild size="sm">
                    <Link href="/signup">Use this template</Link>
                  </Button>
                )}
              </div>
            </div>
          </article>
        ))}
      </div>
      <Dialog wide open={open !== null} onOpenChange={(v) => !v && setOpen(null)} title={open ? TEMPLATES[open].name : ""} description="Sample content.">
        {open && (
          <div className="max-h-[70vh] overflow-auto border border-line">
            <PortfolioView doc={samplePortfolio(open)} />
          </div>
        )}
      </Dialog>
    </>
  );
}
