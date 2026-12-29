import { mockEdit } from "@/lib/ai/mock";
import { api } from "@/lib/client";
import { checkChange, type ChangeOperation } from "@/lib/portfolio/changes";
import { describeElement } from "@/lib/portfolio/elements";
import type { PortfolioDoc } from "@/lib/portfolio/schema";

export interface Proposal {
  id: string | null;
  summary: string;
  operations: ChangeOperation[];
  rejected: string[];
  warnings: string[];
  broad: boolean;
  provider: string;
}

export interface Revision {
  id: string;
  label: string;
  doc: PortfolioDoc;
  created_at: string;
}

export interface PublishInfo {
  slug: string;
  isPublic: boolean;
  publishedAt: string;
}

/** Everything the editor needs from outside, so it can run against the API or in memory. */
export interface EditorBackend {
  save(doc: PortfolioDoc, version: number, label: string): Promise<{ version: number }>;
  propose(instruction: string, selected: string | null, doc: PortfolioDoc): Promise<Proposal>;
  draftCopy(doc: PortfolioDoc): Promise<Proposal>;
  resolve(id: string, status: "applied" | "discarded"): Promise<void>;
  revisions(): Promise<Revision[]>;
  uploadVideo(file: File, progress: (percent: number, phase: "upload" | "compress") => void, signal: AbortSignal): Promise<string>;
  uploadImage(file: File): Promise<string>;
  publish(slug: string): Promise<PublishInfo>;
  setVisibility(isPublic: boolean): Promise<PublishInfo>;
}

export const apiBackend: EditorBackend = {
  save: (doc, version, label) => api("/api/portfolio", { method: "PUT", body: { doc, version, label } }),
  propose: (instruction, selected, doc) => api("/api/ai/edit", { body: { instruction, selected, doc } }),
  draftCopy: (doc) => api("/api/ai/draft", { body: { doc } }),
  resolve: async (id, status) => {
    await api("/api/ai/edit", { method: "PATCH", body: { id, status } });
  },
  revisions: async () => (await api<{ revisions: Revision[] }>("/api/portfolio/revisions")).revisions,
  uploadVideo: async (file, progress, signal) => {
    const { uploadVideo } = await import("./uploadVideo");
    return uploadVideo(file, progress, signal);
  },
  uploadImage: async (file) => {
    const form = new FormData();
    form.set("file", file);
    const response = await fetch("/api/media", { method: "POST", body: form });
    const data = await response.json().catch(() => null);
    if (!response.ok) throw new Error(data?.error ?? "Upload failed.");
    return data.url as string;
  },
  publish: async (slug) => (await api<{ published: PublishInfo }>("/api/portfolio/publish", { body: { slug } })).published,
  setVisibility: async (isPublic) =>
    (await api<{ published: PublishInfo }>("/api/portfolio/publish", { method: "PATCH", body: { isPublic } })).published,
};

/** Development playground only: nothing is stored and the assistant is the rule-based mock. */
export const playgroundBackend: EditorBackend = {
  save: async (_doc, version) => ({ version: version + 1 }),
  propose: async (instruction, selected, doc) => {
    const info = selected ? describeElement(doc, selected) : null;
    const change = mockEdit({
      instruction,
      doc,
      selection: info
        ? { id: info.id, type: info.type, label: info.label, text: info.text, style: doc.styles[info.id] ?? {} }
        : null,
    });
    const checked = checkChange(doc, change, selected);
    return {
      id: null,
      summary: change.summary,
      operations: checked.allowed,
      rejected: checked.rejected.map((r) => r.reason),
      warnings: checked.warnings,
      broad: checked.broad,
      provider: "mock",
    };
  },
  draftCopy: async () => {
    throw new Error("Copy drafting needs the server. It is not part of the playground.");
  },
  resolve: async () => {},
  revisions: async () => [],
  uploadVideo: async () => { throw new Error("Uploads are not available in the playground."); },
  uploadImage: async () => {
    throw new Error("Uploads are not available in the playground.");
  },
  publish: async () => {
    throw new Error("Publishing is not available in the playground.");
  },
  setVisibility: async () => {
    throw new Error("Publishing is not available in the playground.");
  },
};
