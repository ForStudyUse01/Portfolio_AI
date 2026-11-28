import type { Metadata } from "next";
import { AuthForm } from "../AuthForm";

export const metadata: Metadata = { title: "New password" };

export default function Page() {
  return <AuthForm mode="reset" />;
}
