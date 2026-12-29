"use client";

import { useRef, useState } from "react";

export function ProjectGallery({ title, images }: { title: string; images: string[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const [failed, setFailed] = useState<string>();
  const count = images.length;
  const current = index < count ? index : 0;
  function step(delta: number) {
    setFailed(undefined);
    setIndex((current + delta + count) % count);
  }
  return (
    <div className="pf-gallery">
      <button type="button" aria-haspopup="dialog" onClick={() => { setFailed(undefined); setIndex(0); setOpen(true); dialog.current?.showModal(); }}>
        {count === 1 ? "View image" : `View all ${count} images`}
      </button>
      <dialog ref={dialog} aria-label={title + " images"} onClose={() => setOpen(false)} onClick={(event) => {
        if (event.target !== event.currentTarget) return;
        const rect = event.currentTarget.getBoundingClientRect();
        const { clientX: x, clientY: y } = event;
        if (x < rect.left || x > rect.right || y < rect.top || y > rect.bottom) dialog.current?.close();
      }} onKeyDown={(e) => {
        if (e.key === "ArrowLeft") step(-1);
        if (e.key === "ArrowRight") step(1);
      }}>
        <div>
          <strong>{title}</strong>
          <button type="button" onClick={() => dialog.current?.close()}>Close</button>
        </div>
        <section
          className="pf-gallery-stage"
          onTouchStart={({ touches }) => {
            const first = touches[0];
            touch.current = first && touches.length === 1 ? { x: first.clientX, y: first.clientY } : null;
          }}
          onTouchEnd={({ changedTouches }) => {
            const start = touch.current;
            touch.current = null;
            const end = changedTouches[0];
            if (!start || !end || count < 2) return;
            const dx = end.clientX - start.x;
            if (Math.abs(dx) > Math.max(48, Math.abs(end.clientY - start.y) * 1.5)) step(dx < 0 ? 1 : -1);
          }}
        >
          {failed === images[current] ? (
            <p role="status">This image couldn’t load. <button type="button" onClick={() => setFailed(undefined)}>Retry</button></p>
          ) : (
            <img key={images[current]} loading="lazy" src={images[current]} alt={`${title} — image ${current + 1}`}
              onError={() => setFailed(images[current])} />
          )}
        </section>
        {open && count > 1 && (
          <nav className="pf-filmstrip" aria-label="Gallery thumbnails">
            {images.map((src, i) => (
              <button type="button" key={i} aria-label={`Show image ${i + 1}`} aria-pressed={i === current}
                onClick={() => { setFailed(undefined); setIndex(i); }}>
                <img src={src} alt="" />
              </button>
            ))}
          </nav>
        )}
        {count > 1 && (
          <div>
            <button type="button" onClick={() => step(-1)}>Previous</button>
            <span aria-live="polite">{current + 1} / {count}</span>
            <button type="button" onClick={() => step(1)}>Next</button>
          </div>
        )}
      </dialog>
    </div>
  );
}
