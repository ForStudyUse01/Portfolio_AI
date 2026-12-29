"use client";

import { useEffect, useRef, useState } from "react";
import type { Project } from "@/lib/portfolio/schema";
import { checkModel, MODEL_BYTES, MODEL_MIME } from "@/lib/model-file";
import { api, message } from "@/lib/client";
import { ModelViewer } from "@/components/portfolio/ModelViewer";

export function ModelEditor({ model, poster, enabled, onChange }: {
  model: Project["model"]; poster: string; enabled: boolean; onChange: (model?: Project["model"]) => void;
}) {
  const upload = useRef<AbortController | null>(null);
  const latest = useRef(onChange);
  latest.current = onChange;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => () => upload.current?.abort(), []);

  async function add(file: File) {
    if (!enabled || upload.current) return;
    const task = new AbortController();
    upload.current = task;
    setBusy(true);
    setError("");
    try {
      if (!file.name.toLowerCase().endsWith(".glb") || file.size > MODEL_BYTES) throw new Error("Choose a .glb file up to 15 MB.");
      checkModel(await file.arrayBuffer());
      task.signal.throwIfAborted();
      const ticket = await api<{ local: true } | { local?: false; signedUrl: string; url: string }>("/api/models", { body: { size: file.size } });
      task.signal.throwIfAborted();
      const response = await fetch(ticket.local ? "/api/models" : ticket.signedUrl, {
        method: "PUT", body: file, headers: { "Content-Type": MODEL_MIME }, signal: task.signal,
      });
      if (!response.ok) throw new Error("Model upload failed. Try again.");
      const url = ticket.local ? (await response.json()).url : ticket.url;
      task.signal.throwIfAborted();
      latest.current({ name: file.name.slice(0, 200), url });
    } catch (cause) {
      if (!task.signal.aborted) setError(message(cause));
    } finally {
      upload.current = null;
      setBusy(false);
    }
  }

  return (
    <details className="rounded-control border border-line p-2">
      <summary className="cursor-pointer">3D model</summary>
      <div className="mt-2 space-y-2">
        <p className="text-xs text-muted">One self-contained GLB up to 15 MB. The model file is accessible to anyone with its direct URL.</p>
        <label className="block">{model ? "Replace 3D model" : "Upload 3D model"}
          <input type="file" accept=".glb,model/gltf-binary" className="block w-full" disabled={busy || !enabled}
            onChange={event => { const file = event.target.files?.[0]; event.target.value = ""; if (file) void add(file); }} />
        </label>
        {busy && <p role="status">Uploading model… <button type="button" className="underline" onClick={() => upload.current?.abort()}>Cancel</button></p>}
        {error && <p role="alert">{error}</p>}
        {model && <div className="space-y-2">
          <p className="break-all">{model.name}</p>
          <ModelViewer model={model} title={model.name} poster={poster} onChange={patch => onChange({ ...model, ...patch })} />
          <button type="button" className="underline" disabled={busy} onClick={() => onChange(undefined)}>Remove from project</button>
        </div>}
      </div>
    </details>
  );
}
