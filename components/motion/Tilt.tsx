"use client";
import * as React from "react";
import { motion, useAnimationFrame, useInView, useMotionValue, useSpring, useTransform, type MotionValue } from "motion/react";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { springs } from "@/lib/motion";
import { cn } from "@/lib/utils";

const Lean = React.createContext<{ x: MotionValue<number>; y: MotionValue<number> } | null>(null);

/**
 * A surface that leans towards the pointer like a card held in the hand.
 * With `idle` it also rocks gently on its own, so foil keeps catching the light
 * on touch screens. Children can sit at different depths with `depth`.
 */
export function Tilt({ children, className, max = 9, idle = false }: { children: React.ReactNode; className?: string; max?: number; idle?: boolean }) {
  const reduce = useReducedMotion();
  const box = React.useRef<HTMLDivElement>(null);
  const seen = useInView(box);
  const held = React.useRef(false);
  const tx = useMotionValue(0);
  const ty = useMotionValue(0);
  const x = useSpring(tx, springs.tilt);
  const y = useSpring(ty, springs.tilt);
  const rotateY = useTransform(x, (v) => v * max);
  const rotateX = useTransform(y, (v) => v * -max);
  const lean = React.useMemo(() => ({ x, y }), [x, y]);

  useAnimationFrame((t) => {
    if (!idle || reduce || held.current || !seen) return;
    tx.set(Math.sin(t / 1900) * 0.42);
    ty.set(Math.sin(t / 2600 + 1) * 0.34);
  });

  return (
    <Lean.Provider value={lean}>
      <motion.div
        ref={box}
        className={cn("relative transform-3d", className)}
        style={{ rotateX, rotateY, transformPerspective: 1300 }}
        onPointerMove={(e) => {
          if (reduce || e.pointerType !== "mouse") return;
          held.current = true;
          const r = e.currentTarget.getBoundingClientRect();
          tx.set(((e.clientX - r.left) / r.width) * 2 - 1);
          ty.set(((e.clientY - r.top) / r.height) * 2 - 1);
        }}
        onPointerLeave={() => {
          held.current = false;
          tx.set(0);
          ty.set(0);
        }}
      >
        {children}
      </motion.div>
    </Lean.Provider>
  );
}

/** Holographic foil: bands of light that slide across as the surface around it tilts. */
export function Foil({ className, strength = 1 }: { className?: string; strength?: number }) {
  const still = useMotionValue(0);
  const lean = React.useContext(Lean);
  const x = useTransform(lean?.x ?? still, (v) => `${v * 24}%`);
  const y = useTransform(lean?.y ?? still, (v) => `${v * 14}%`);
  const gx = useTransform(lean?.x ?? still, (v) => `${v * 38}%`);
  const gy = useTransform(lean?.y ?? still, (v) => `${v * 38}%`);
  return (
    <div aria-hidden className={cn("pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]", className)} style={{ opacity: strength }}>
      <motion.div
        style={{ x, y }}
        className="absolute -inset-[45%] bg-[linear-gradient(112deg,transparent_24%,rgb(125_211_252/0.5)_33%,rgb(253_230_138/0.55)_39%,rgb(255_255_255/0.9)_44%,rgb(165_243_252/0.5)_49%,rgb(253_186_116/0.45)_56%,rgb(186_230_253/0.5)_62%,transparent_72%)] mix-blend-hard-light"
      />
      <motion.div style={{ x: gx, y: gy }} className="absolute -inset-[60%] bg-[radial-gradient(closest-side,rgb(255_255_255/0.55),transparent_55%)] mix-blend-soft-light" />
    </div>
  );
}

/** Fine engraved curves, like the pattern printed on banknotes. */
export function Guilloche({ className, seed = 1 }: { className?: string; seed?: number }) {
  const paths = React.useMemo(() => {
    const petals = 10 + (seed % 7);
    return Array.from({ length: 16 }, (_, k) => {
      const r = 34 + k * 14.5, wave = 9 + k * 0.9;
      let d = "";
      for (let i = 0; i <= 300; i++) {
        const a = (i / 300) * Math.PI * 2;
        const q = r + wave * Math.sin(a * petals + (k % 2 ? 1 : -1) * k * 0.42);
        d += `${i ? "L" : "M"}${(200 + Math.cos(a) * q).toFixed(1)} ${(200 + Math.sin(a) * q).toFixed(1)}`;
      }
      return d;
    });
  }, [seed]);
  return (
    <svg aria-hidden viewBox="0 0 400 400" preserveAspectRatio="xMidYMid slice" className={cn("pointer-events-none absolute inset-0 size-full", className)} fill="none" stroke="currentColor" strokeWidth="0.8">
      {paths.map((d) => <path key={d.slice(0, 40)} d={d} />)}
    </svg>
  );
}
