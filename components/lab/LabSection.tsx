"use client";
import * as React from "react";
import { motion, useScroll, useTransform } from "motion/react";
import type { CueId } from "@/components/three/cues";
import { cn } from "@/lib/utils";

/**
 * One scene of the lab: a giant word the beads pass in front of, a short
 * explanation, and something to play with. On big screens they sit side by side
 * and hold still for a moment while you scroll; on small ones they stack.
 */
export function LabSection({ id, cue, word, tone, title, children, demo, flip = false }: {
  id: string;
  cue: CueId;
  word: string;
  tone: string;
  title: string;
  children: React.ReactNode;
  demo: React.ReactNode;
  /** Puts the demo on the left. */
  flip?: boolean;
}) {
  const ref = React.useRef<HTMLElement>(null);
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const drift = useTransform(p, [0, 1], flip ? ["-9vw", "9vw"] : ["9vw", "-9vw"]);
  const enter = useTransform(p, [0.12, 0.37], [1, 0], { ease: (t) => 1 - (1 - t) ** 3 });

  return (
    <section ref={ref} id={id} data-cue={cue} aria-labelledby={`${id}-title`} className="relative pin:h-[180svh]">
      {/* Behind the beads */}
      <div data-fade aria-hidden className="pointer-events-none absolute inset-0 -z-[15] overflow-x-clip">
        <div
          style={{ "--letters": word.length } as React.CSSProperties}
          className={cn(
            // --room runs from the screen edge to the demo card, so every word fits beside it whatever its length.
            "h-full px-5 [--room:calc(50vw+min(50vw,42rem)-43rem)] sm:px-8 lg:px-0 pin:sticky pin:top-0 pin:h-[100svh]",
            flip
              ? "text-right lg:pl-[calc(100vw-var(--room)-1rem)] lg:text-left"
              : "lg:pr-[calc(100vw-var(--room)-1rem)] lg:text-right",
          )}
        >
          <motion.span
            style={{ x: drift }}
            className={cn(
              "block whitespace-nowrap pt-[11svh] font-display text-[27vw] font-bold leading-[0.8] tracking-[-0.07em] will-change-transform motion-reduce:transform-none!",
              "lg:text-[length:min(36svh,calc((var(--room)+0.5rem)/(var(--letters)*0.52)))]",
              tone,
            )}
          >
            {word}
          </motion.span>
        </div>
      </div>

      <div
        data-fade
        className={cn(
          "mx-auto grid max-w-[84rem] gap-8 px-5 pb-24 pt-[calc(11svh+22vw+37svh)] sm:px-8",
          "lg:min-h-[max(100svh,44rem)] lg:items-center lg:gap-12 lg:py-20 pin:sticky pin:top-0 pin:h-[100svh] pin:min-h-0 pin:pb-0",
          flip ? "lg:grid-cols-[minmax(0,41rem)_1fr]" : "lg:grid-cols-[1fr_minmax(0,41rem)]",
        )}
      >
        <div className={cn("lg:self-end lg:pb-[7svh]", flip && "lg:order-2 lg:justify-self-end")}>
          <div className="halo max-w-md">
            <h2 id={`${id}-title`} className="text-[clamp(1.9rem,2.9vw,2.7rem)] font-bold leading-[1.05] text-ink">
              <span className="sr-only">{word}: </span>
              {title}
            </h2>
            <div className="mt-3 text-base leading-relaxed text-ink-soft sm:text-lg">{children}</div>
          </div>
        </div>
        <motion.div
          style={{ "--in": enter } as React.CSSProperties}
          className={cn(
            "min-w-0",
            "pin:[transform:perspective(1600px)_translate3d(0,calc(var(--in)*22svh),0)_rotateY(calc(var(--in)*var(--swing)))]",
            flip ? "[--swing:16deg]" : "[--swing:-16deg]",
          )}
        >
          {demo}
        </motion.div>
      </div>
    </section>
  );
}

/** Pause switch shared by every demo: visitors who prefer less motion start them by hand. */
export function usePlaying(reduce: boolean) {
  const [playing, setPlaying] = React.useState(false);
  React.useEffect(() => setPlaying(!reduce), [reduce]);
  return [playing, setPlaying] as const;
}
