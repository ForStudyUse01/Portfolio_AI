"use client";

import { Lock, Pin, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button, Dialog, EmptyState, Input, Notice, PageHeader, Panel, Switch } from "@/components/ui";
import { api, message } from "@/lib/client";
import { cn } from "@/lib/cn";
import type { RepoAnalysis } from "@/lib/github/analyze";

interface Repo {
  id: string;
  full_name: string;
  is_private: boolean;
  is_fork: boolean;
  description: string;
  html_url: string;
  analysis: RepoAnalysis | null;
  user_pinned: boolean;
}
interface Data {
  configured: boolean;
  installations: { id: string; account: string; type: string; selection: string; status: string; stale: boolean }[];
  repositories: Repo[];
}

const STATUS: Record<string, [("success" | "warning" | "danger"), string]> = {
  connected: ["success", "GitHub connected. Pick repositories to analyse."],
  requested: ["warning", "Your request was sent to an organisation owner. Come back after they approve it, then choose Link existing installation."],
  none: ["warning", "No installation was found on your account. Choose Connect GitHub to install the app."],
  cancelled: ["warning", "GitHub did not finish. Nothing was connected."],
  bad_state: ["danger", "That GitHub link expired or did not start here. Connect again from this page."],
  forbidden: ["danger", "Your GitHub account does not have access to that installation."],
  failed: ["danger", "Connecting to GitHub failed. Try again."],
  not_configured: ["danger", "GitHub is not set up on this site."],
};

function Consent({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const [agreed, setAgreed] = useState(false);
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Before you connect" description="Read-only access, only to what you authorise.">
      <div className="space-y-3 text-sm">
        <div>
          <h3 className="font-semibold">On GitHub you choose one of two options</h3>
          <ul className="list-disc pl-4">
            <li><strong>All repositories</strong>: every repository on that account, including private and future ones.</li>
            <li><strong>Only select repositories</strong>: just the ones you tick.</li>
          </ul>
        </div>
        <div>
          <h3 className="font-semibold">What is read</h3>
          <p>Repository details, languages, topics, README files, file names, recent commit counts and up to three manifest files such as package.json. Deeper source reading happens only if you switch it on.</p>
        </div>
        <div>
          <h3 className="font-semibold">What never happens</h3>
          <p>No writing, pushing, deleting or administration. Environment, key and credential files are skipped, secrets are scrubbed, source code is not stored, and nothing is used for training.</p>
        </div>
        <p>
          How it is used: to suggest projects and describe them on your portfolio. Summaries may be sent to the configured AI model. <Link href="/privacy" className="underline">Full details</Link>
        </p>
        <label className="flex items-start gap-2">
          <input type="checkbox" className="mt-1" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
          <span>I understand, including that private repositories I authorise will be read.</span>
        </label>
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" disabled={!agreed} onClick={() => (window.location.href = "/api/github/connect?mode=authorize")}>
            Link existing installation
          </Button>
          <Button disabled={!agreed} onClick={() => (window.location.href = "/api/github/connect?mode=install")}>
            Continue to GitHub
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

export function GitHubManager({ status }: { status?: string }) {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [deep, setDeep] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState("");
  const [disconnecting, setDisconnecting] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await api<Data>("/api/github/repos"));
      setError(null);
    } catch (cause) {
      setError(message(cause));
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const run = async (work: () => Promise<unknown>, done?: string) => {
    setBusy(true);
    try {
      await work();
      if (done) toast.success(done);
      await load();
    } catch (cause) {
      toast.error(message(cause));
    } finally {
      setBusy(false);
    }
  };

  const analyze = async () => {
    const ids = [...picked];
    const failures: string[] = [];
    setProgress({ done: 0, total: ids.length });
    try {
      for (let i = 0; i < ids.length; i += 3) {
        const { results } = await api<{ results: { ok: boolean; error?: string }[] }>("/api/github/analyze", {
          body: { ids: ids.slice(i, i + 3), deep },
        });
        failures.push(...results.filter((r) => !r.ok).map((r) => r.error ?? "Failed"));
        setProgress({ done: Math.min(i + 3, ids.length), total: ids.length });
      }
      if (failures.length) toast.error(`${failures.length} of ${ids.length} could not be analysed. ${failures[0]}`);
      else toast.success("Analysis complete");
    } catch (cause) {
      toast.error(message(cause));
    } finally {
      setProgress(null);
      await load();
    }
  };

  const toggle = (id: string) =>
    setPicked((s) => {
      const next = new Set(s);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const connected = !!data?.installations.length;
  const repos = (data?.repositories ?? [])
    .filter((r) => r.full_name.toLowerCase().includes(filter.toLowerCase()))
    // Highest transparent score first; unanalysed repositories keep recency order.
    .sort((a, b) => (b.analysis?.score ?? -1) - (a.analysis?.score ?? -1));
  const notice = status ? STATUS[status] : undefined;

  return (
    <div className="mx-auto w-full max-w-5xl p-4 sm:p-8 [&>*]:max-w-4xl">
      <PageHeader
        title="GitHub Integration"
        body="Find your strongest work and choose which projects appear on your portfolio."
        actions={data?.configured && <Button onClick={() => setConsent(true)}>{connected ? "Add or change access" : "Connect GitHub"}</Button>}
      />
      {notice && <Notice tone={notice[0]} className="mb-4">{notice[1]}</Notice>}
      {error && <Notice tone="danger" className="mb-4">{error}</Notice>}
      {!data && !error && <p role="status" className="text-muted">Loading your GitHub connection…</p>}
      {data && !data.configured && (
        <EmptyState
          title="GitHub import is not set up on this site"
          body="You can still add your projects by hand, with links and pictures."
          action={
            <Button asChild>
              <Link href="/dashboard/editor?tab=content">Add projects</Link>
            </Button>
          }
        />
      )}
      {data?.configured && !connected && (
        <EmptyState title="GitHub is not connected" body="Connect with read-only access. You decide whether to share all repositories or only some." action={<Button onClick={() => setConsent(true)}>Connect GitHub</Button>} />
      )}

      {connected && (
        <>
          <Panel className="divide-y divide-line">
            {data.installations.map((i) => (
              <div key={i.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                <span>
                  <strong>{i.account}</strong> <span className="text-muted">{i.selection === "all" ? "all repositories" : "selected repositories"}</span>
                </span>
                {i.status !== "active" ? (
                  <span className="text-danger">Access {i.status}. Reconnect to continue.</span>
                ) : i.stale ? (
                  <Button size="sm" variant="secondary" onClick={() => (window.location.href = "/api/github/connect?mode=authorize")}>
                    Confirm organisation access
                  </Button>
                ) : (
                  <span className="text-success">Connected</span>
                )}
              </div>
            ))}
          </Panel>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" disabled={busy} onClick={() => run(() => api("/api/github/repos", { body: {} }), "Repository list updated")}>
              <RefreshCw /> Refresh list
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setDisconnecting(true)}>
              Disconnect GitHub
            </Button>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Input aria-label="Filter repositories" placeholder="Filter repositories" value={filter} onChange={(e) => setFilter(e.target.value)} className="max-w-xs" />
            <div className="w-64">
              <Switch label="Deeper source analysis" checked={deep} onChange={setDeep} />
            </div>
          </div>
          {deep && <p className="mt-1 text-sm text-muted">Reads up to five source files per repository. They are not stored.</p>}
          <div className="sticky top-0 z-10 flex flex-wrap items-center gap-2 bg-paper py-3">
            <span className="mr-auto text-sm" role="status">
              {progress ? `Analysing ${progress.done} of ${progress.total}…` : `${picked.size} selected`}
            </span>
            <Button size="sm" variant="secondary" disabled={!picked.size || !!progress} loading={!!progress} onClick={analyze}>
              Analyse selected
            </Button>
            <Button
              size="sm"
              disabled={!picked.size || picked.size > 20 || busy || !!progress}
              onClick={() =>
                run(async () => {
                  const { added } = await api<{ added: number }>("/api/github/add", { body: { ids: [...picked] } });
                  toast.success(added ? `Added ${added} project(s) to your portfolio` : "Those are already on your portfolio");
                  setPicked(new Set());
                })
              }
            >
              Add to portfolio
            </Button>
          </div>

          {!repos.length && <EmptyState title="No repositories to show" body={filter ? "Nothing matches that filter." : "Refresh the list, or grant access to more repositories on GitHub."} />}
          <ul className="space-y-2">
            {repos.map((r) => (
              <li key={r.id}>
                <Panel className={cn("p-3", picked.has(r.id) && "border-cobalt")}>
                  <div className="flex items-start gap-3">
                    <input type="checkbox" aria-label={`Select ${r.full_name}`} className="mt-1 size-4 accent-cobalt" checked={picked.has(r.id)} onChange={() => toggle(r.id)} />
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2">
                        <a href={r.html_url} target="_blank" rel="noopener noreferrer" className="break-all font-semibold hover:underline">{r.full_name}</a>
                        {r.is_private && <span className="inline-flex items-center gap-1 text-xs text-muted"><Lock className="size-3" /> Private</span>}
                        {r.is_fork && <span className="text-xs text-muted">Fork</span>}
                      </p>
                      <p className="text-sm text-muted">{r.analysis?.purpose || r.description || "No description"}</p>
                      {r.analysis && (
                        <>
                          <p className="mt-1 text-sm">
                            {[...r.analysis.languages.slice(0, 4), ...r.analysis.frameworks].join(", ")}
                            <span className="text-muted"> | {r.analysis.commits90d} commits in 90 days</span>
                          </p>
                          <details className="mt-1 text-sm">
                            <summary className="cursor-pointer">Score {r.analysis.score}: why</summary>
                            <ul className="mt-1 text-muted">
                              {r.analysis.signals.map((s) => (
                                <li key={s.label}>{s.points > 0 ? "+" : ""}{s.points} {s.label}</li>
                              ))}
                            </ul>
                          </details>
                        </>
                      )}
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={r.user_pinned ? "Unpin" : "Pin as a favourite"}
                      aria-pressed={r.user_pinned}
                      title="Pinned repositories rank higher on the next analysis"
                      className={cn(r.user_pinned && "text-cobalt")}
                      onClick={() => run(() => api("/api/github/repos", { method: "PATCH", body: { id: r.id, pinned: !r.user_pinned } }))}
                    >
                      <Pin />
                    </Button>
                  </div>
                </Panel>
              </li>
            ))}
          </ul>
        </>
      )}

      <Consent open={consent} onOpenChange={setConsent} />
      <Dialog open={disconnecting} onOpenChange={setDisconnecting} title="Disconnect GitHub?" description="The app is uninstalled from your personal account and stored repository data is deleted. Projects already on your portfolio stay. Organisation owners remove organisation installations on GitHub.">
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setDisconnecting(false)}>Cancel</Button>
          <Button variant="danger" loading={busy} onClick={async () => {
            await run(() => api("/api/github/disconnect", { body: {} }), "GitHub disconnected");
            setDisconnecting(false);
          }}>
            Disconnect
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
