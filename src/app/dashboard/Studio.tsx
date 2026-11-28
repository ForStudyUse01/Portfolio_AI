"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { apiBackend } from "@/components/editor/backend";
import { ThemeControls } from "@/components/editor/StylePanel";
import { PortfolioView, TEMPLATES } from "@/components/portfolio/PortfolioView";
import { ScaledPreview } from "@/components/portfolio/ScaledPreview";
import { Button, Dialog, PageHeader, Panel } from "@/components/ui";
import { message } from "@/lib/client";
import { TEMPLATE_IDS, type PortfolioDoc, type TemplateId } from "@/lib/portfolio/schema";

function useDraft(initialDoc: PortfolioDoc, initialVersion: number) {
  const router = useRouter();
  const [saved, setSaved] = useState({ doc: initialDoc, version: initialVersion });
  const [doc, setDoc] = useState(initialDoc);
  const [saving, setSaving] = useState(false);
  const save = async (next: PortfolioDoc, label: string, done: string) => {
    setSaving(true);
    try {
      const { version } = await apiBackend.save(next, saved.version, label);
      setSaved({ doc: next, version });
      setDoc(next);
      toast.success(done);
      router.refresh();
    } catch (error) {
      toast.error(message(error));
    } finally {
      setSaving(false);
    }
  };
  return { doc, setDoc, saved, saving, save };
}

export function TemplatePicker(props: { initialDoc: PortfolioDoc; initialVersion: number }) {
  const { saved, saving, save } = useDraft(props.initialDoc, props.initialVersion);
  const [preview, setPreview] = useState<TemplateId | null>(null);
  const withTemplate = (id: TemplateId): PortfolioDoc => ({ ...saved.doc, templateId: id });
  const use = (id: TemplateId) => save(withTemplate(id), `Switched to ${TEMPLATES[id].name}`, `Now using ${TEMPLATES[id].name}`);

  return (
    <div className="mx-auto w-full max-w-5xl p-4 sm:p-8">
      <PageHeader title="Templates" body="Previews use your own content. Switching keeps every detail." />
      <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
        {TEMPLATE_IDS.map((id) => {
          const active = saved.doc.templateId === id;
          return (
            <article key={id}>
              <ScaledPreview doc={withTemplate(id)} height={300} label={`${TEMPLATES[id].name} with your content`} className={`rounded-panel border-2 ${active ? "border-cobalt" : "border-line"}`} />
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-semibold">{TEMPLATES[id].name}</h2>
                  <p className="text-sm text-muted">{TEMPLATES[id].description}</p>
                </div>
                <div className="flex gap-2">
                  <Button variant="secondary" size="sm" onClick={() => setPreview(id)}>
                    Preview
                  </Button>
                  <Button size="sm" disabled={active || saving} onClick={() => use(id)}>
                    {active ? "In use" : "Use"}
                  </Button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
      <Dialog wide open={preview !== null} onOpenChange={(v) => !v && setPreview(null)} title={preview ? TEMPLATES[preview].name : ""} description="Your content in this template.">
        {preview && (
          <>
            <div className="max-h-[62vh] overflow-auto border border-line">
              <PortfolioView doc={withTemplate(preview)} />
            </div>
            <div className="mt-3 flex justify-end">
              <Button
                disabled={saved.doc.templateId === preview}
                loading={saving}
                onClick={async () => {
                  await use(preview);
                  setPreview(null);
                }}
              >
                Use this template
              </Button>
            </div>
          </>
        )}
      </Dialog>
    </div>
  );
}

export function AppearanceStudio(props: { initialDoc: PortfolioDoc; initialVersion: number }) {
  const { doc, setDoc, saved, saving, save } = useDraft(props.initialDoc, props.initialVersion);
  const dirty = doc !== saved.doc;
  return (
    <div className="mx-auto w-full max-w-6xl p-4 sm:p-8">
      <PageHeader
        title="Appearance"
        body="Changes preview instantly. Save to keep them, publish to share them."
        actions={
          <>
            <Button variant="secondary" disabled={!dirty} onClick={() => setDoc(saved.doc)}>
              Discard
            </Button>
            <Button disabled={!dirty} loading={saving} onClick={() => save(doc, "Changed appearance", "Appearance saved")}>
              Save
            </Button>
          </>
        }
      />
      <div className="grid gap-6 lg:grid-cols-[18rem_minmax(0,1fr)]">
        <Panel className="h-fit p-4">
          <ThemeControls doc={doc} commit={(next) => setDoc(next)} />
        </Panel>
        <Panel className="max-h-[75vh] overflow-auto">
          <PortfolioView doc={doc} />
        </Panel>
      </div>
    </div>
  );
}
