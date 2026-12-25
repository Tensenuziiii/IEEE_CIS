"use client";
import { MotionConfig } from "motion/react";

/** Global motion config: honours prefers-reduced-motion everywhere (transforms disabled, opacity kept). */
export function MotionProvider({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
