"use client";
import * as React from "react";
import { motion, useInView } from "motion/react";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { cn } from "@/lib/utils";

/** Meter Fill (16): fills 0 → value with a spring when scrolled into view, plus a specular shimmer sweep. */
export function MeterFill({ value, max, className, tone = "cobalt", label }: { value: number; max: number; className?: string; tone?: "cobalt" | "amber" | "gold"; label?: string }) {
  const reduce = useReducedMotion();
  // Observe the full-width track (the fill itself starts at scaleX 0, i.e. zero area).
  const track = React.useRef<HTMLDivElement>(null);
  const inView = useInView(track, { once: true, margin: "-40px" });
  const pct = Math.max(0, Math.min(1, max ? value / max : 0));
  const color = { cobalt: "from-cobalt to-azure", amber: "from-amber to-gold", gold: "from-gold to-[#fcd34d]" }[tone];
  return (
    <div
      ref={track}
      role="meter"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-label={label}
      className={cn("relative h-2 w-full overflow-hidden rounded-full bg-ink/[0.07]", className)}
    >
      <motion.div
        className={cn("absolute inset-0 origin-left rounded-full bg-gradient-to-r", color)}
        initial={{ scaleX: reduce ? pct : 0 }}
        animate={{ scaleX: inView || reduce ? pct : 0 }}
        transition={{ type: "spring", stiffness: 70, damping: 18, mass: 1 }}
      >
        <span className="absolute inset-y-0 left-0 w-1/3 animate-shimmer bg-gradient-to-r from-transparent via-white/70 to-transparent" />
      </motion.div>
    </div>
  );
}
