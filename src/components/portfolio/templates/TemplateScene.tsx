import type { ReactNode } from "react";

export function TemplateScene({ kind, children }: {
  kind: "film" | "relief" | "prints";
  children?: ReactNode;
}) {
  return (
    <div className={`co-scene co-scene-${kind}`} data-depth-scene="">
      <div className="co-scene-object">
        {kind === "prints" ? (
          <>
            <div className="co-print-back" aria-hidden="true" />
            <div className="co-print-middle" aria-hidden="true" />
            <div className="co-print-front">{children}</div>
          </>
        ) : kind === "film" ? (
          <div className="co-film" aria-hidden="true">
            <div className="co-film-back" />
            <div className="co-film-glass">{children}</div>
            <div className="co-film-front" />
          </div>
        ) : (
          <div className="co-relief" aria-hidden="true">
            <div className="co-relief-back" />
            <div className="co-relief-middle" />
            <div className="co-relief-front" />
          </div>
        )}
      </div>
    </div>
  );
}
