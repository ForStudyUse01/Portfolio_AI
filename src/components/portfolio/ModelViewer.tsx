"use client";

import { useEffect, useRef, useState } from "react";
import { Box, Minus, Plus, RotateCcw, RotateCw, X } from "lucide-react";
import type { ViewerControls } from "./model-renderer";
import "./model-viewer.css";

export function ModelViewer({ src, title, poster }: { src: string; title: string; poster?: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const container = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [controls, setControls] = useState<ViewerControls>();
  const [error, setError] = useState("");
  const [spinning, setSpinning] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const host = container.current;
    if (!open || !host) return;
    let active = true;
    let dispose: (() => void) | undefined;
    const fail = (reason: string) => {
      if (!active) return;
      setControls(undefined);
      setSpinning(false);
      setError(reason);
    };
    void import("./model-renderer").then(({ mountModel }) => {
      if (!active) return;
      try { dispose = mountModel(host, src, result => { if (active) setControls(result); }, fail); }
      catch { fail("3D is unavailable in this browser. The project image is still available."); }
    }).catch(() => fail("The viewer could not load. Try again."));
    return () => { active = false; dispose?.(); };
  }, [open, src, retry]);

  function clear() {
    setControls(undefined);
    setError("");
    setSpinning(false);
  }

  return (
    <div className="pf-model">
      <button type="button" className="pf-model-trigger" aria-haspopup="dialog" onClick={() => {
        clear();
        dialog.current?.showModal();
        setOpen(true);
      }}><Box size={17} /> View 3D model</button>
      <dialog ref={dialog} aria-label={title + " 3D viewer"} onClose={() => { setOpen(false); clear(); }}>
        <header className="pf-model-header">
          <h2>{title}</h2>
          <button type="button" aria-label="Close 3D viewer" onClick={() => dialog.current?.close()}><X /></button>
        </header>
        {open && <>
          <div className="pf-model-stage">
            {!controls && poster && <img className="pf-model-poster" src={poster} alt={title + " project image"} />}
            <div ref={container} className="pf-model-canvas" hidden={Boolean(error)} />
            {!controls && <div className="pf-model-message" role="status">{error || "Loading 3D model…"}
              {error && <button type="button" onClick={() => { clear(); setRetry(retry + 1); }}>Retry</button>}
            </div>}
          </div>
          <div className="pf-model-tools" role="group" aria-label="Model controls">
            <button type="button" disabled={!controls} onClick={() => controls?.orbit(-1)} aria-label="Rotate left"><RotateCcw /></button>
            <button type="button" disabled={!controls} onClick={() => controls?.orbit(1)} aria-label="Rotate right"><RotateCw /></button>
            <button type="button" disabled={!controls} onClick={() => controls?.zoom(.82)} aria-label="Zoom in"><Plus /></button>
            <button type="button" disabled={!controls} onClick={() => controls?.zoom(1.22)} aria-label="Zoom out"><Minus /></button>
            <button type="button" disabled={!controls} onClick={() => controls?.reset()}>Reset view</button>
            <button type="button" disabled={!controls} aria-pressed={spinning} onClick={() => {
              controls?.spin(!spinning);
              setSpinning(!spinning);
            }}>Auto-rotate</button>
          </div>
          {controls && <p className="pf-model-hint">Drag to orbit. Pinch or use the zoom buttons to see details.</p>}
        </>}
      </dialog>
    </div>
  );
}
