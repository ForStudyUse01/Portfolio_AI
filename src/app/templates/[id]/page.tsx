import { asset } from "@/lib/preview";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PortfolioView, TEMPLATES } from "@/components/portfolio/PortfolioView";
import { sampleShowcase } from "@/lib/portfolio/sample";
import { TEMPLATE_IDS, type TemplateId } from "@/lib/portfolio/schema";

type Props = { params: Promise<{ id: string }> };

const find = (id: string) => TEMPLATE_IDS.find((t): t is TemplateId => t === id);

export function generateStaticParams() {
  return TEMPLATE_IDS.map((id) => ({ id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const id = find((await params).id);
  return { title: id ? `${TEMPLATES[id].name} sample` : "Template", robots: { index: false } };
}

/** One template at full size, so its scrolling can be tried before choosing it. */
export default async function TemplateDemo({ params }: Props) {
  const id = find((await params).id);
  if (!id) notFound();
  const doc = sampleShowcase(id);
  if (id === "signal" || id === "pressbook") {
    const ledger = doc.projects.find((p) => p.id === "ledger");
    if (ledger) {
      ledger.imageUrl = asset("/ledger-volume.svg");
      ledger.gallery = [asset("/ledger-audit.svg")];
    }
  }
  return (
    <>
      <p className="flex flex-wrap justify-between gap-2 border-b border-line bg-paper px-4 py-2 text-sm">
        <span>{TEMPLATES[id].name}, shown with a fictional person.</span>
        <Link href={`/templates#${id}`} className="font-semibold text-cobalt underline">
          All templates
        </Link>
      </p>
      <PortfolioView doc={doc} as="main" />
    </>
  );
}
