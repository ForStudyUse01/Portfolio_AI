import type { Metadata } from "next";
import { requireUser } from "@/lib/session";
import { GitHubManager } from "./GitHubManager";

export const metadata: Metadata = { title: "GitHub Integration" };

export default async function GitHubPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requireUser();
  const { status } = await searchParams;
  return <GitHubManager status={status} />;
}
