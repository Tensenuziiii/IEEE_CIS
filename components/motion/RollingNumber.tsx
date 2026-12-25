"use client";
import * as React from "react";
import { animate, motion, useInView, useMotionValue, useTransform } from "motion/react";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { cn } from "@/lib/utils";

/** One turn of the wheel. The second 0 makes the seam between 9 and 0 invisible. */
const WHEEL = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0];
const wrap = (n: number) => ((n % 10) + 10) % 10;

function Digit({ d, live, delay }: { d: number; live: boolean; delay: number }) {
  const turn = useMotionValue(0);
  const y = useTransform(turn, (t) => `${-wrap(t)}em`);
  const goal = React.useRef<number | null>(null);

  React.useEffect(() => {
    if (!live) return;
    const first = goal.current === null;
    // First time: a whole extra turn, like a slot machine. After that: the short way round, so 0 to 9 is one step.
    goal.current = goal.current === null ? 10 + d : goal.current + wrap(d - goal.current + 5) - 5;
    const roll = animate(turn, goal.current, {
      type: "spring",
      stiffness: first ? 90 : 150,
      damping: 20,
      mass: 0.9,
      restDelta: 0.001,
      restSpeed: 0.01,
      delay: first ? delay : 0,
    });
    return () => roll.stop();
  }, [d, live, delay, turn]);

  return (
    <span className="relative inline-block h-[1em] w-[0.62em] overflow-hidden">
      <motion.span className="absolute inset-x-0 top-0 flex flex-col" style={{ y }}>
        {WHEEL.map((n, i) => (
          <span key={i} className="grid h-[1em] place-items-center leading-none">{n}</span>
        ))}
      </motion.span>
    </span>
  );
}

/** Odometer digits: each one spins to its value when first seen, and rolls again whenever the value changes. */
export function RollingNumber({ value, pad = 0, className }: { value: number; pad?: number; className?: string }) {
  const ref = React.useRef<HTMLSpanElement>(null);
  const seen = useInView(ref, { once: true });
  const reduce = useReducedMotion();
  const text = String(Math.max(0, Math.round(value))).padStart(pad, "0");
  return (
    <span ref={ref} className={cn("inline-flex tabular-nums", className)}>
      <span className="sr-only">{text}</span>
      <span aria-hidden className="inline-flex">
        {reduce ? text : [...text].map((c, i) => <Digit key={text.length - i} d={Number(c)} live={seen} delay={i * 0.04} />)}
      </span>
    </span>
  );
}
