"use client";

import { Button } from "@/components/ui";

export default function DashboardError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div role="alert" className="mx-auto max-w-md p-10 text-center">
      <h1 className="text-2xl font-semibold">This page could not load</h1>
      <p className="mt-2 text-muted">Check your connection and try again. If it keeps happening, the database may need its migrations applied.</p>
      <Button className="mt-4" onClick={reset}>
        Try again
      </Button>
    </div>
  );
}
