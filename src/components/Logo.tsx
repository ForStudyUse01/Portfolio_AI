import Link from "next/link";

/** The mark is a selection frame around a line of text: pick a part of your story, change it. */
export function Logo({ href = "/", light }: { href?: string; light?: boolean }) {
  const frame = light ? "#fff" : "var(--color-cobalt)";
  return (
    <Link href={href} className="inline-flex items-center gap-2 whitespace-nowrap font-display text-lg font-bold">
      <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden>
        <rect x="3" y="3" width="16" height="16" fill="none" stroke={frame} strokeWidth="1.5" />
        {[
          [0.5, 0.5],
          [16.5, 0.5],
          [0.5, 16.5],
          [16.5, 16.5],
        ].map(([x, y]) => (
          <rect key={`${x}-${y}`} x={x} y={y} width="5" height="5" fill={frame} />
        ))}
        <rect x="6" y="10" width="10" height="2.5" fill={light ? "#fff" : "var(--color-ink)"} />
      </svg>
      YourStory AI
    </Link>
  );
}
