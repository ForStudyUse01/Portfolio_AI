import type { Metadata } from "next";
import { requirePortfolio } from "@/lib/session";
import { AppearanceStudio } from "../Studio";

export const metadata: Metadata = { title: "Appearance" };

export default async function Appearance() {
  const { draft } = await requirePortfolio();
  return <AppearanceStudio initialDoc={draft.doc} initialVersion={draft.version} />;
}
