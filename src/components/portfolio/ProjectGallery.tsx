"use client";

import { useRef, useState } from "react";

export function ProjectGallery({ title, images }: { title: string; images: string[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(0);
  const count = images.length;
  const current = index < count ? index : 0;
  function step(delta: number) {
    setIndex((current + delta + count) % count);
  }
  return (
    <div className="pf-gallery">
      <button type="button" onClick={() => { setIndex(0); dialog.current?.showModal(); }}>
        {count === 1 ? "View image" : `View all ${count} images`}
      </button>
      <dialog ref={dialog} aria-label={title + " images"} onKeyDown={(e) => {
        if (e.key === "ArrowLeft") step(-1);
        if (e.key === "ArrowRight") step(1);
      }}>
        <div>
          <strong>{title}</strong>
          <button type="button" onClick={() => dialog.current?.close()}>Close</button>
        </div>
        <img loading="lazy" src={images[current]} alt={`${title} — image ${current + 1}`} />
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
