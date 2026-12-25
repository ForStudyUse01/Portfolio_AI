"use client";

import { Check, FileUp, Loader2, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button, Field, Input, Notice, PageHeader, Panel, Textarea } from "@/components/ui";
import { api, message } from "@/lib/client";
import { cn } from "@/lib/cn";
import { MAX_RESUME_BYTES } from "@/lib/files";
import type { ResumeExtraction } from "@/lib/resume/schema";
import { ReviewForm } from "./ReviewForm";

interface ResumeState {
  id: string;
  fileName: string;
  status: "uploaded" | "processing" | "review" | "applied" | "failed";
  error: string | null;
  extraction: ResumeExtraction | null;
}

function upload(file: File, onProgress: (percent: number) => void): Promise<{ id: string; file_name: string }> {
  // XMLHttpRequest because fetch cannot report upload progress.
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/resume");
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onerror = () => reject(new Error("The upload was interrupted. Check your connection."));
    xhr.onload = () => {
      let data: { resume?: { id: string; file_name: string }; error?: string } = {};
      try {
        data = JSON.parse(xhr.responseText);
      } catch {
        // Non-JSON error page.
      }
      if (xhr.status < 300 && data.resume) resolve(data.resume);
      else reject(new Error(data.error ?? `Upload failed (${xhr.status}).`));
    };
    const form = new FormData();
    form.set("file", file);
    xhr.send(form);
  });
}

export function ResumeFlow({ initial, aiNote }: { initial: ResumeState | null; aiNote: string | null }) {
  const router = useRouter();
  const [resume, setResume] = useState(initial);
  const [progress, setProgress] = useState<number | null>(null);
  const [processing, setProcessing] = useState(false);
  const [applying, setApplying] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(initial?.status === "failed" ? initial.error : null);
  const input = useRef<HTMLInputElement>(null);
  const busy = progress !== null || processing || applying;

  const process = async (id: string, fileName: string) => {
    setProcessing(true);
    setError(null);
    try {
      const result = await api<{ extraction: ResumeExtraction }>("/api/resume/extract", { body: { id } });
      setResume({ id, fileName, status: "review", error: null, extraction: result.extraction });
    } catch (cause) {
      setError(message(cause));
      setResume({ id, fileName, status: "failed", error: message(cause), extraction: null });
    } finally {
      setProcessing(false);
    }
  };

  const accept = async (file: File | undefined) => {
    if (!file || busy) return;
    setError(null);
    if (!/\.(pdf|docx)$/i.test(file.name)) return setError("Choose a PDF or DOCX file.");
    if (file.size > MAX_RESUME_BYTES) return setError("Resumes must be 5 MB or smaller.");
    setProgress(0);
    try {
      const saved = await upload(file, setProgress);
      setProgress(null);
      setResume({ id: saved.id, fileName: saved.file_name, status: "uploaded", error: null, extraction: null });
      await process(saved.id, saved.file_name);
    } catch (cause) {
      setProgress(null);
      setError(message(cause));
    }
  };

  const remove = async () => {
    if (!resume) return;
    try {
      await api("/api/resume", { method: "DELETE", body: { id: resume.id } });
      setResume(null);
      setError(null);
      toast.success("Resume removed");
    } catch (cause) {
      toast.error(message(cause));
    }
  };

  const apply = async (extraction: ResumeExtraction) => {
    if (!resume) return;
    setApplying(true);
    try {
      await api("/api/resume/apply", { body: { id: resume.id, extraction } });
      setResume({ ...resume, status: "applied", extraction: null });
      toast.success("Added to your portfolio. The uploaded file was deleted.");
      router.refresh();
    } catch (cause) {
      toast.error(message(cause));
    } finally {
      setApplying(false);
    }
  };

  const steps = [
    ["Upload", !!resume],
    ["Extract", resume?.status === "review" || resume?.status === "applied"],
    ["Review and apply", resume?.status === "applied"],
  ] as const;

  return (
    <div className="mx-auto w-full max-w-5xl p-4 sm:p-8 [&>*]:max-w-3xl">
      <PageHeader
        title="Resume"
        body="PDF or DOCX, up to 5 MB. Nothing reaches your portfolio until you have checked it."
        actions={
          resume?.status !== "applied" && (
            <Button asChild variant="secondary">
              <Link href="/dashboard/editor?tab=content">
                <Pencil /> Edit details
              </Link>
            </Button>
          )
        }
      />
      {aiNote && <Notice tone="warning" className="mb-4">{aiNote}</Notice>}
      <ol className="mb-4 flex flex-wrap gap-4 text-sm">
        {steps.map(([label, done], i) => (
          <li key={label} className={cn("flex items-center gap-1.5", done ? "text-success" : "text-muted")}>
            {done ? <Check className="size-4" /> : <span>{i + 1}.</span>}
            {label}
          </li>
        ))}
      </ol>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void accept(e.dataTransfer.files[0]);
        }}
        className={cn("rounded-panel border-2 border-dashed p-8 text-center", dragging ? "border-cobalt bg-cobalt-wash" : "border-line-strong")}
      >
        <FileUp className="mx-auto size-7 text-muted" aria-hidden />
        <p className="mt-2 font-medium">{resume ? "Drop a new file to replace your resume" : "Drop your resume here"}</p>
        <input ref={input} type="file" accept=".pdf,.docx" className="sr-only" aria-label="Resume file" onChange={(e) => {
          void accept(e.target.files?.[0]);
          e.target.value = "";
        }} />
        <Button variant="secondary" className="mt-3" disabled={busy} onClick={() => input.current?.click()}>
          Choose file
        </Button>
        {progress !== null && (
          <div className="mx-auto mt-4 max-w-xs text-sm" role="status">
            <progress value={progress} max={100} className="w-full" /> Uploading {progress}%
          </div>
        )}
        {processing && (
          <p className="mt-4 flex items-center justify-center gap-2 text-sm" role="status">
            <Loader2 className="size-4 animate-spin" /> Reading your resume and extracting details…
          </p>
        )}
      </div>

      {error && <Notice tone="danger" className="mt-3">{error}</Notice>}

      {resume && (
        <Panel className="mt-4 flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
          <span className="min-w-0 truncate">
            <strong>{resume.fileName}</strong>{" "}
            <span className="text-muted">{resume.status === "applied" ? "applied, file deleted" : resume.status}</span>
          </span>
          <span className="flex gap-2">
            {(resume.status === "uploaded" || resume.status === "failed" || resume.status === "processing") && (
              <Button size="sm" disabled={busy} onClick={() => process(resume.id, resume.fileName)}>
                Process
              </Button>
            )}
            <Button size="sm" variant="ghost" disabled={busy} onClick={remove}>
              <Trash2 /> Remove
            </Button>
          </span>
        </Panel>
      )}

      {resume?.status === "applied" && (
        <Panel className="mt-4 flex flex-wrap items-center justify-between gap-3 p-4">
          <p className="text-sm">
            <strong className="block">Your details are in the portfolio.</strong>
            <span className="text-muted">Change any of them, or add more, whenever you like.</span>
          </p>
          <span className="flex flex-wrap gap-2">
            <Button asChild>
              <Link href="/dashboard/editor?tab=content">
                <Pencil /> Edit details
              </Link>
            </Button>
            <Button asChild variant="secondary">
              <Link href="/dashboard/portfolio">View portfolio</Link>
            </Button>
          </span>
        </Panel>
      )}

      {resume?.status === "review" && resume.extraction && (
        <ReviewForm key={resume.id} extraction={resume.extraction} applying={applying} onApply={apply} />
      )}
    </div>
  );
}
