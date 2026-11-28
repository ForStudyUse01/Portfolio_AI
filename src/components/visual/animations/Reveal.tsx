import type { ReactNode } from "react";
import { BlurFade } from "./blur-fade";

/** Scroll reveal for public pages. The editor and `motion: none` get plain markup. */
export function Reveal({ on, delay = 0, children }: { on: boolean; delay?: number; children: ReactNode }) {
  if (!on) return <>{children}</>;
  return (
    <BlurFade inView delay={delay} duration={0.55} offset={14} direction="up" blur="3px">
      {children}
    </BlurFade>
  );
}
