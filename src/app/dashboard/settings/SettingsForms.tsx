"use client";

import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { Button, Dialog, Field, Input, Notice, PageHeader, Panel, Switch } from "@/components/ui";
import { api, message } from "@/lib/client";
import { slugProblem } from "@/lib/portfolio/publish";

export function SettingsForms(props: { email: string; username: string; displayName: string; confirmBroad: boolean; local: boolean }) {
  const [username, setUsername] = useState(props.username);
  const [displayName, setDisplayName] = useState(props.displayName);
  const [confirmBroad, setConfirmBroad] = useState(props.confirmBroad);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [typed, setTyped] = useState("");
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const problem = username ? slugProblem(username) : null;

  const patch = async (body: Record<string, unknown>, done: string) => {
    setBusy(true);
    try {
      await api("/api/profile", { method: "PATCH", body });
      toast.success(done);
      return true;
    } catch (error) {
      toast.error(message(error));
      return false;
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-5xl p-4 sm:p-8 [&>*]:max-w-2xl">
      <PageHeader title="Settings" />
      <div className="space-y-6">
        <Panel className="p-4">
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              void patch({ displayName, ...(username ? { username } : {}) }, "Account saved");
            }}
          >
            <h2 className="text-lg font-semibold">Account</h2>
            <p className="text-sm text-muted">{props.email}</p>
            <Field label="Display name">
              <Input value={displayName} maxLength={200} onChange={(e) => setDisplayName(e.target.value)} />
            </Field>
            <Field label="Username" hint="Unique across YourStory AI." error={problem ?? undefined}>
              <Input value={username} maxLength={30} onChange={(e) => setUsername(e.target.value.toLowerCase())} />
            </Field>
            <Button type="submit" loading={busy} disabled={!!problem}>
              Save account
            </Button>
          </form>
        </Panel>

        <Panel className="p-4">
          <h2 className="mb-2 text-lg font-semibold">AI editing and privacy</h2>
          <Switch
            label="Ask me to confirm large design changes"
            checked={confirmBroad}
            disabled={busy}
            onChange={async (value) => {
              setConfirmBroad(value);
              if (!(await patch({ confirmBroadChanges: value }, "Preference saved"))) setConfirmBroad(!value);
            }}
          />
          <p className="mt-2 text-sm text-muted">
            Your private repositories and resumes are not used to train models. <Link href="/privacy" className="underline">How your data is used</Link>
          </p>
          <p className="mt-2 text-sm text-muted">
            <Link href={props.local ? "/reset-password" : "/forgot-password"} className="underline">
              Change your password
            </Link>
          </p>
        </Panel>

        <Panel className="border-danger/40 p-4">
          <h2 className="text-lg font-semibold">Delete account</h2>
          <p className="mt-1 text-sm text-muted">Removes your portfolio, public page, history, stored files and GitHub link. This cannot be undone.</p>
          <Button variant="danger" className="mt-3" onClick={() => setDeleting(true)}>
            Delete account
          </Button>
        </Panel>
      </div>

      <Dialog open={deleting} onOpenChange={setDeleting} title="Delete your account permanently?" description={`Type ${props.email} to confirm.`}>
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setDeleteError(null);
            try {
              await api("/api/account/delete", { body: { confirm: typed } });
              window.location.href = "/";
            } catch (error) {
              setDeleteError(message(error));
              setBusy(false);
            }
          }}
        >
          <Input aria-label="Your email" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
          {deleteError && <Notice tone="danger">{deleteError}</Notice>}
          <Button type="submit" variant="danger" loading={busy} disabled={typed.trim().toLowerCase() !== props.email.toLowerCase()}>
            Delete everything
          </Button>
        </form>
      </Dialog>
    </div>
  );
}
