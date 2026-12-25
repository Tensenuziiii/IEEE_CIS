"use client";
import * as React from "react";
import { AnimatePresence, motion, useInView } from "motion/react";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { springs } from "@/lib/motion";
import type { TurnoutBar } from "@/lib/stats";
import { cn, formatDate } from "@/lib/utils";

const PER_BEAD = 10;
const look = {
  attended: "bg-[radial-gradient(circle_at_34%_28%,#d6f0ff_0,#3aa3dc_22%,#00629b_58%,#04344f)]",
  "signed up": "bg-[radial-gradient(circle_at_34%_28%,#fff4d6_0,#f8b33c_22%,#d97706_60%,#8a4a03)]",
} as const;

/**
 * Chart Highlight (14): turnout counted in beads, ten people to a bead.
 * They drop into place when the chart is first seen. Pointing at a column (or
 * tabbing to it) dims the others and springs its details into view.
 */
export function BeadChart({ bars }: { bars: TurnoutBar[] }) {
  const reduce = useReducedMotion();
  const [active, setActive] = React.useState<number | null>(null);
  const wrap = React.useRef<HTMLDivElement>(null);
  const seen = useInView(wrap, { once: true, amount: 0.35 }) || reduce;
  const tallest = Math.max(1, ...bars.map((b) => Math.round(b.value / PER_BEAD)));
  const shown = active === null ? null : bars[active];

  return (
    <figure ref={wrap} className="relative" onPointerLeave={() => setActive(null)}>
      <div className="flex items-end justify-between gap-1 border-b border-ink/15 [--bead:clamp(0.85rem,2.1vw,1.45rem)]" style={{ height: `calc(${tallest} * var(--bead) * 0.93 + 2.6rem)` }}>
        {bars.map((b, i) => {
          const beads = Math.max(1, Math.round(b.value / PER_BEAD));
          return (
            <div
              key={b.id}
              tabIndex={0}
              role="img"
              aria-label={`${b.title}, ${formatDate(b.date)}: ${b.value} ${b.kind}`}
              onPointerEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              onBlur={() => setActive(null)}
              className={cn("relative flex h-full flex-1 flex-col items-center justify-end rounded-t-xl transition-opacity duration-200", active !== null && active !== i && "opacity-35")}
            >
              <motion.span
                className="mb-1.5 text-sm font-semibold tabular-nums text-ink"
                initial={false}
                animate={{ opacity: seen ? 1 : 0, y: seen ? 0 : 8 }}
                transition={{ ...springs.settle, delay: reduce ? 0 : 0.35 + i * 0.06 + beads * 0.03 }}
              >
                {b.value}
              </motion.span>
              <span className="flex flex-col-reverse items-center">
                {Array.from({ length: beads }, (_, k) => (
                  <motion.span
                    key={k}
                    className={cn("-mt-[calc(var(--bead)*0.07)] size-[var(--bead)] rounded-full", look[b.kind])}
                    initial={false}
                    animate={seen ? { y: 0, opacity: 1 } : { y: -260 - k * 14, opacity: 0 }}
                    transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 210, damping: 19, delay: i * 0.06 + k * 0.03 }}
                  />
                ))}
              </span>
            </div>
          );
        })}
      </div>
      <div aria-hidden className="mt-2 flex justify-between gap-1 text-sm text-ink-soft">
        {bars.map((b) => <span key={b.id} className="flex-1 whitespace-pre-line text-center leading-tight">{b.label}</span>)}
      </div>

      <figcaption className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-ink-soft">
        {(["attended", "signed up"] as const).map((kind) => bars.some((b) => b.kind === kind) && (
          <span key={kind} className="flex items-center gap-2">
            <span aria-hidden className={cn("size-3.5 rounded-full", look[kind])} /> {kind === "attended" ? "Came along" : "Signed up so far"}
          </span>
        ))}
        <span>One bead is {PER_BEAD} people</span>
      </figcaption>

      <AnimatePresence>
        {shown && active !== null && (
          <motion.div
            key="details"
            layout
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={springs.elastic}
            className="glass-strong pointer-events-none absolute top-0 z-10 w-44 rounded-2xl px-4 py-3"
            style={{ left: `clamp(0px, calc(${((active + 0.5) / bars.length) * 100}% - 5.5rem), calc(100% - 11rem))` }}
          >
            <p className="font-display text-2xl font-bold leading-none text-ink">{shown.value}</p>
            <p className="mt-1 text-xs text-ink-soft">{shown.kind}</p>
            <p className="mt-2 text-sm font-semibold leading-tight text-ink">{shown.title}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </figure>
  );
}
