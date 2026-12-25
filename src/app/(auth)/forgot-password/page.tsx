import type { Metadata } from "next";
import { isLocalDatabase } from "@/lib/env";
import { AuthForm } from "../AuthForm";

export const metadata: Metadata = { title: "Reset password" };

export default function Page() {
  return <AuthForm mode="forgot" local={isLocalDatabase()} />;
}
