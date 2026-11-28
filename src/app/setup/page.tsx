import { redirect } from "next/navigation";
import { SiteHeader } from "@/components/SiteHeader";
import { isSupabaseConfigured } from "@/lib/env";

export default function Setup() {
  if (isSupabaseConfigured()) redirect("/dashboard");
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-xl px-4 py-12">
        <h1 className="text-title font-semibold">Accounts are not set up yet</h1>
        <p className="mt-3 text-muted">
          This deployment has no database connection, so signing in is unavailable. Whoever runs it needs to set these variables and apply the
          migrations in <code>supabase/migrations</code>.
        </p>
        <ul className="mt-4 space-y-1 font-mono text-sm">
          <li>NEXT_PUBLIC_SUPABASE_URL</li>
          <li>NEXT_PUBLIC_SUPABASE_ANON_KEY</li>
          <li>SUPABASE_SERVICE_ROLE_KEY</li>
        </ul>
        <p className="mt-4 text-muted">The README has step by step instructions.</p>
      </main>
    </>
  );
}
