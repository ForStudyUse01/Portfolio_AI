import type { Metadata } from "next";
import { hasGoogleSignIn, isLocalDatabase } from "@/lib/env";
import { AuthForm } from "../AuthForm";

export const metadata: Metadata = { title: "Log in" };

const ERRORS: Record<string, string> = {
  google: "Google sign-in could not start. Try again, or use your email.",
  link: "That link is invalid or has expired. Request a new one.",
};

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  return <AuthForm mode="login" local={isLocalDatabase()} google={hasGoogleSignIn()} next={next} initialError={error ? ERRORS[error] : undefined} />;
}
