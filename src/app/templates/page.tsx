import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import { TemplateList } from "./TemplateList";

export const metadata: Metadata = { title: "Templates" };

export default function TemplatesPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-4 py-12">
        <h1 className="text-title font-semibold">Templates</h1>
        <p className="mt-2 text-muted">Live previews with a sample person. Yours would show your own work.</p>
        <TemplateList />
      </main>
    </>
  );
}
