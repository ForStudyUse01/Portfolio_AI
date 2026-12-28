import type { Metadata } from "next";
import { hasGoogleSignIn, isLocalDatabase } from "@/lib/env";
import { AuthForm } from "../AuthForm";

export const metadata: Metadata = { title: "Sign up" };

export default async function Page({ searchParams }: { searchParams: Promise<{ name?: string | string[] }> }) {
  const { name } = await searchParams;
  // The landing page's title card passes the typed name along.
  return <AuthForm mode="signup" local={isLocalDatabase()} google={hasGoogleSignIn()} name={typeof name === "string" ? name.slice(0, 120) : undefined} />;
}
