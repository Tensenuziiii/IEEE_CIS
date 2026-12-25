"use client";
import { motion } from "motion/react";
import { springs } from "@/lib/motion";

/** Checkmark Draw (10): ring then tick drawn with pathLength 0 → 1, crisp spring finish. */
export function AnimatedCheckmark({ size = 56, tone = "#047857" }: { size?: number; tone?: string }) {
  return (
    <motion.svg
      width={size}
      height={size}
      viewBox="0 0 52 52"
      initial={{ scale: 0.8 }}
      animate={{ scale: 1 }}
      transition={{ ...springs.elastic, delay: 0.45 }}
      aria-hidden
    >
      <motion.circle cx="26" cy="26" r="23" fill={`${tone}14`} stroke="none" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }} />
      <motion.circle
        cx="26" cy="26" r="23" fill="none" stroke={tone} strokeWidth="2.5" strokeLinecap="round"
        style={{ rotate: -90, transformOrigin: "50% 50%" }}
        initial={{ pathLength: 0 }} animate={{ pathLength: 1 }}
        transition={{ duration: 0.5, ease: [0.65, 0, 0.35, 1] }}
      />
      <motion.path
        d="M15 27.5 L22.5 34.5 L37.5 18.5" fill="none" stroke={tone} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"
        initial={{ pathLength: 0 }} animate={{ pathLength: 1 }}
        transition={{ type: "spring", stiffness: 260, damping: 20, delay: 0.42 }}
      />
    </motion.svg>
  );
}
