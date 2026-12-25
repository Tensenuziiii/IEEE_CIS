"use client";
import * as React from "react";
import { motion, motionValue, useSpring, useTransform, type MotionValue } from "motion/react";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { ease, springs } from "@/lib/motion";

const LETTERS = [..."IEEE CIS"];

function Letter({ char, lift, index, still }: { char: string; lift: MotionValue<number>; index: number; still: boolean }) {
  const spring = useSpring(lift, springs.rubberBand);
  const y = useTransform(spring, (v) => `${v * -0.13}em`);
  if (char === " ") return <span className="inline-block w-[0.2em]" />;
  return (
    <motion.span
      className="relative -mr-[0.065em] inline-block"
      initial={still ? false : { y: "70%", opacity: 0 }}
      whileInView={{ y: "0%", opacity: 1 }}
      viewport={{ once: true }}
      transition={{ duration: 0.9, ease: ease.out, delay: index * 0.05 }}
    >
      <motion.span style={{ y }} className="relative inline-block will-change-transform">
        <span className="bg-gradient-to-b from-azure to-cobalt bg-clip-text text-transparent">{char}</span>
        <motion.span aria-hidden style={{ opacity: spring }} className="absolute inset-0 bg-gradient-to-b from-gold to-amber bg-clip-text text-transparent">{char}</motion.span>
      </motion.span>
    </motion.span>
  );
}

/** The chapter's name across the whole footer. Letters hop up and turn gold as the pointer passes. */
export function Wordmark() {
  const still = useReducedMotion();
  const row = React.useRef<HTMLDivElement>(null);
  const [lifts] = React.useState(() => LETTERS.map(() => motionValue(0)));

  const move = (clientX: number | null) => {
    const kids = row.current?.children;
    if (!kids || still) return;
    lifts.forEach((m, i) => {
      if (clientX === null) return m.set(0);
      const r = kids[i].getBoundingClientRect();
      m.set(Math.exp(-(((clientX - (r.left + r.width / 2)) / (r.width * 0.95)) ** 2)));
    });
  };

  return (
    <div
      ref={row}
      aria-hidden
      onPointerMove={(e) => move(e.clientX)}
      onPointerLeave={() => move(null)}
      className="flex select-none justify-center whitespace-nowrap font-display text-[25.5vw] font-bold leading-[0.78] 2xl:text-[24rem]"
    >
      {LETTERS.map((c, i) => <Letter key={i} char={c} lift={lifts[i]} index={i} still={still} />)}
    </div>
  );
}
