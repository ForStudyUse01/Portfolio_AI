"use client";

/** Scroll- and pointer-driven motion for the landing page. Reduced motion switches every transform off in CSS. */
import { motion, useScroll, useSpring, useTransform, type MotionValue } from "framer-motion";
import { useRef } from "react";
import { cn } from "@/lib/cn";

const still = "motion-reduce:!transform-none";

/** A frame that lies back in space and stands up as it scrolls into view. */
export function TiltIn({ children, className }: { children: React.ReactNode; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: box, offset: ["start 0.95", "start 0.15"] });
  const progress = useSpring(scrollYProgress, { stiffness: 140, damping: 30, restDelta: 0.001 });
  const rotateX = useTransform(progress, [0, 1], [26, 0]);
  const scale = useTransform(progress, [0, 1], [0.9, 1]);
  return (
    <div ref={box} className={cn("[perspective:1400px]", className)}>
      {/* Hinged at the bottom edge, so the frame only ever gets narrower than its column. */}
      <motion.div style={{ rotateX, scale, transformOrigin: "50% 100%" }} className={still}>
        {children}
      </motion.div>
    </div>
  );
}

const WORDS = ["Upload", "Check", "Publish", "Share"];

/** Two lines of very large words that slide past each other as the page moves. Decoration only. */
export function BigWords() {
  const band = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: band, offset: ["start end", "end start"] });
  const forward = useTransform(scrollYProgress, [0, 1], ["0%", "-30%"]);
  const back = useTransform(scrollYProgress, [0, 1], ["-30%", "0%"]);

  const line = (x: MotionValue<string>, outline?: boolean) => (
    <motion.p
      style={{ x }}
      className={cn(
        "title-type flex w-max items-center gap-8 whitespace-nowrap py-1 text-[clamp(3.5rem,11vw,10rem)] uppercase",
        outline && "text-transparent [-webkit-text-stroke:2px_var(--color-cobalt)]",
        still,
      )}
    >
      {[...WORDS, ...WORDS].map((word, i) => (
        <span key={i} className="flex items-center gap-8">
          {word}
          <span className="size-[0.18em] bg-cobalt" />
        </span>
      ))}
    </motion.p>
  );

  return (
    <div ref={band} aria-hidden className="overflow-hidden py-16">
      {line(forward)}
      {line(back, true)}
    </div>
  );
}

const CARD_TONES = ["on-dark bg-night", "bg-surface text-ink", "on-dark bg-cobalt"];

/** The three steps as full-screen cards: each slides over the last, which shrinks away behind it. */
export function StackScenes({ scenes }: { scenes: { title: string; body: string }[] }) {
  const list = useRef<HTMLOListElement>(null);
  const { scrollYProgress } = useScroll({ target: list, offset: ["start start", "end end"] });
  return (
    <ol ref={list}>
      {scenes.map((scene, i) => (
        <Card key={scene.title} {...scene} index={i} count={scenes.length} progress={scrollYProgress} />
      ))}
    </ol>
  );
}

function Card({ title, body, index, count, progress }: { title: string; body: string; index: number; count: number; progress: MotionValue<number> }) {
  const scale = useTransform(progress, [index / count, 1], [1, 1 - (count - 1 - index) * 0.07]);
  return (
    <li className="sticky top-0 h-svh" style={{ paddingTop: `${index * 1.5}rem` }}>
      <motion.div style={{ scale }} className={cn("flex h-full origin-top flex-col justify-center shadow-[0_-24px_60px_-30px_rgb(0_0_0/0.45)]", CARD_TONES[index % CARD_TONES.length], still)}>
        <div className="mx-auto w-full max-w-6xl px-4">
          <h2 className="title-type text-hero uppercase">{title}</h2>
          <p className="mt-6 max-w-lg text-xl opacity-80">{body}</p>
          {/* Where this step falls in the three. */}
          <div className="mt-10 flex gap-2" role="img" aria-label={`Step ${index + 1} of ${count}`}>
            {Array.from({ length: count }, (_, step) => (
              <span key={step} className={cn("h-1.5 w-16 bg-current", step > index && "opacity-25")} />
            ))}
          </div>
        </div>
      </motion.div>
    </li>
  );
}

/** A button that leans toward the mouse. Touch and keyboard see an ordinary button. */
export function Magnetic({ children, className }: { children: React.ReactNode; className?: string }) {
  const x = useSpring(0, { stiffness: 220, damping: 16 });
  const y = useSpring(0, { stiffness: 220, damping: 16 });
  return (
    <motion.span
      style={{ x, y }}
      className={cn("inline-grid", still, className)}
      onPointerMove={(e) => {
        if (e.pointerType !== "mouse") return;
        const box = e.currentTarget.getBoundingClientRect();
        x.set((e.clientX - box.x - box.width / 2) * 0.25);
        y.set((e.clientY - box.y - box.height / 2) * 0.4);
      }}
      onPointerLeave={() => {
        x.set(0);
        y.set(0);
      }}
    >
      {children}
    </motion.span>
  );
}
