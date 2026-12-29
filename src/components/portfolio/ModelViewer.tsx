"use client";

import { useEffect, useRef, useState } from "react";
import { Box, Minus, Plus, RotateCcw, RotateCw, X } from "lucide-react";
import { DEFAULT_MODEL_LIGHT, type HotspotAnchor, type ModelPresentation } from "@/lib/portfolio/model-presentation";
import { ModelLightingEditor } from "./ModelLightingEditor";
import type { ViewerControls } from "./model-renderer";
import "./model-viewer.css";

const NO_HOTSPOTS: [] = [];

export function ModelViewer({ model, title, poster, onChange }: {
  model: ModelPresentation;
  title: string;
  poster?: string;
  onChange?: (patch: Partial<Pick<ModelPresentation, "hotspots" | "lighting">>) => void;
}) {
  const src = model.url;
  const lighting = model.lighting ?? DEFAULT_MODEL_LIGHT;
  const hotspots = model.hotspots ?? NO_HOTSPOTS;
  const dialog = useRef<HTMLDialogElement>(null);
  const markers = useRef<(HTMLButtonElement | null)[]>([]);
  const gesture = useRef<{ x: number; y: number } | null>(null);
  const [activeHotspot, setActiveHotspot] = useState(-1);
  const [placing, setPlacing] = useState(false);
  const [anchor, setAnchor] = useState<HotspotAnchor>();
  const [hotspotTitle, setHotspotTitle] = useState("");
  const [hotspotText, setHotspotText] = useState("");
  const [clip, setClip] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [placementError, setPlacementError] = useState("");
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
      setPlaying(false);
      setError(reason);
    };
    void import("./model-renderer").then(({ mountModel }) => {
      if (!active) return;
      try { dispose = mountModel(host, src, result => { if (active) setControls(result); }, fail); }
      catch { fail("3D is unavailable in this browser. The project image is still available."); }
    }).catch(() => fail("The viewer could not load. Try again."));
    return () => { active = false; dispose?.(); };
  }, [open, src, retry]);

  useEffect(() => { controls?.light(lighting); }, [controls, lighting]);
  useEffect(() => {
    controls?.markers(hotspots, points => {
      points.forEach((point, index) => {
        const marker = markers.current[index];
        if (!marker) return;
        marker.style.left = point.x + "%";
        marker.style.top = point.y + "%";
        marker.style.visibility = point.visible ? "visible" : "hidden";
      });
    });
  }, [controls, hotspots]);

  function pick(x: number, y: number) {
    const selected = controls?.pick(x, y);
    if (!selected) {
      setPlacementError("Aim at the surface of the model.");
      return;
    }
    setPlacementError("");
    setPlacing(false);
    setAnchor(selected);
  }

  function selectHotspot(index: number) {
    setActiveHotspot(index);
    if (onChange) {
      const hotspot = hotspots[index]!;
      setAnchor(hotspot);
      setHotspotTitle(hotspot.title);
      setHotspotText(hotspot.description);
      setPlacing(false);
    }
  }

  function clear() {
    setControls(undefined);
    setError("");
    setSpinning(false);
    setPlaying(false);
    setClip(0);
    setActiveHotspot(-1);
    setAnchor(undefined);
    setPlacing(false);
    setPlacementError("");
    setHotspotTitle("");
    setHotspotText("");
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
          <div className="pf-model-stage" style={{ "--model-background": lighting.background } as React.CSSProperties}>
            {!controls && poster && <img className="pf-model-poster" src={poster} alt={title + " project image"} />}
            <div ref={container} className="pf-model-canvas" data-placing={placing || undefined} hidden={Boolean(error)}
              onPointerDown={event => { gesture.current = { x: event.clientX, y: event.clientY }; }}
              onPointerCancel={() => { gesture.current = null; }}
              onPointerUp={event => {
                const from = gesture.current;
                gesture.current = null;
                if (!placing || !from || Math.hypot(event.clientX - from.x, event.clientY - from.y) > 7) return;
                const box = event.currentTarget.getBoundingClientRect();
                pick((event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height);
              }} />
            {controls && hotspots.map((item, index) => (
              <button key={index} ref={element => { markers.current[index] = element; }} type="button"
                className="pf-model-marker" aria-label={item.title} aria-pressed={index === activeHotspot}
                onClick={() => selectHotspot(index)}>{index + 1}</button>
            ))}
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
          {controls && controls.clips.length > 0 && (
            <div className="pf-model-tools" role="group" aria-label="Animation playback">
              <select aria-label="Animation clip" value={clip} onChange={event => {
                const index = Number(event.target.value);
                setClip(index);
                controls.animation(index, playing);
              }}>{controls.clips.map((item, index) => <option key={index} value={index}>{item.name}</option>)}</select>
              <button type="button" onClick={() => {
                controls.animation(clip, !playing);
                setPlaying(!playing);
              }}>{playing ? "Pause animation" : "Play animation"}</button>
              <button type="button" onClick={() => controls.animation(clip, playing, true)}>Restart clip</button>
            </div>
          )}
          {hotspots.length > 0 && (
            <div className="pf-model-hotspots">
              <div className="pf-model-tools" role="group" aria-label="Hotspots">
                {hotspots.map((item, index) => (
                  <button key={index} type="button" aria-pressed={index === activeHotspot} onClick={() => selectHotspot(index)}>{item.title}</button>
                ))}
              </div>
              {hotspots[activeHotspot] && <p aria-live="polite">{hotspots[activeHotspot]!.description}</p>}
            </div>
          )}
          {onChange && controls && (
            <div className="pf-model-editor">
              <div className="pf-model-tools">
                <button type="button" disabled={hotspots.length >= 12} aria-pressed={placing} onClick={() => {
                  setActiveHotspot(-1);
                  setAnchor(undefined);
                  setHotspotTitle("");
                  setHotspotText("");
                  setPlacementError("");
                  setPlacing(!placing);
                }}>{placing ? "Cancel placement" : "Place hotspot"}</button>
                {placing && <button type="button" onClick={() => pick(.5, .5)}>Place at center</button>}
              </div>
              {placing && <p>Click or tap the model surface to place a marker.</p>}
              {placementError && <p role="alert">{placementError}</p>}
              {anchor && <div className="pf-model-fields">
                <label>Hotspot title<input value={hotspotTitle} maxLength={80} onChange={event => setHotspotTitle(event.target.value)} /></label>
                <label>Hotspot description<textarea value={hotspotText} maxLength={500} onChange={event => setHotspotText(event.target.value)} /></label>
                <div className="pf-model-tools">
                  <button type="button" disabled={!hotspotTitle.trim()} onClick={() => {
                    const item = { mesh: anchor.mesh, point: anchor.point, title: hotspotTitle.trim(), description: hotspotText.trim() };
                    const next = activeHotspot < 0 ? [...hotspots, item] : hotspots.map((spot, index) => index === activeHotspot ? item : spot);
                    onChange({ hotspots: next });
                    if (activeHotspot < 0) setActiveHotspot(next.length - 1);
                    setAnchor(undefined);
                  }}>Save hotspot</button>
                  {activeHotspot >= 0 && <button type="button" onClick={() => {
                    onChange({ hotspots: hotspots.filter((_, index) => index !== activeHotspot) });
                    setActiveHotspot(-1);
                    setAnchor(undefined);
                  }}>Remove hotspot</button>}
                </div>
              </div>}
              <ModelLightingEditor value={lighting} onChange={next => onChange({ lighting: next })} />
            </div>
          )}
        </>}
      </dialog>
    </div>
  );
}
