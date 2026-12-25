"use client";
import { motion } from "motion/react";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { cn } from "@/lib/utils";

/** Bouncing Dots (04): three cobalt→azure dots on a staggered sinusoidal bounce. */
export function BouncingDots({ className, label = "Loading", light = false }: { className?: string; label?: string; light?: boolean }) {
  const reduce = useReducedMotion();
  const colors = light ? ["#ffffff", "#e0f2fe", "#ffffff"] : ["#00629B", "#0284C7", "#38BDF8"];
  return (
    <span role="status" aria-label={label} className={cn("inline-flex items-end gap-1.5", className)}>
      {colors.map((c, i) => (
        <motion.span
          key={i}
          className="block size-2 rounded-full"
          style={{ backgroundColor: c }}
          animate={reduce ? { opacity: [0.4, 1, 0.4] } : { y: [0, -7, 0] }}
          transition={{ duration: 0.6, repeat: Infinity, ease: "easeInOut", delay: i * 0.12 }}
        />
      ))}
    </span>
  );
}
