import type { Metadata } from "next";
import { requirePortfolio } from "@/lib/session";
import { TemplatePicker } from "../Studio";

export const metadata: Metadata = { title: "Templates" };

export default async function Templates() {
  const { draft } = await requirePortfolio();
  return <TemplatePicker initialDoc={draft.doc} initialVersion={draft.version} />;
}
