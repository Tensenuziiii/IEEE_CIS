"use client";
import * as React from "react";
import { createPortal } from "react-dom";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { useStage } from "@/hooks/useStage";
import { drawBead } from "@/lib/beads";
import type { Tone } from "@/lib/palette";

const TONES: Tone[] = ["cobalt", "azure", "sky", "gold", "gold", "white"];
const LIFE = 3.2;

/** A fountain of glossy beads over the whole page. Plays once, wherever `from` is (0 to 1 across the screen). */
export function BeadBurst({ from = { x: 0.5, y: 0.6 }, count = 170 }: { from?: { x: number; y: number }; count?: number }) {
  const reduce = useReducedMotion();
  const [playing, setPlaying] = React.useState(true);
  const beads = React.useRef<{ x: number; y: number; vx: number; vy: number; r: number; tone: Tone }[] | null>(null);
  const age = React.useRef(0);

  const stage = useStage((g, { w, h, dt }) => {
    age.current += dt;
    g.clearRect(0, 0, w, h);
    if (age.current > LIFE) return setPlaying(false);
    beads.current ??= Array.from({ length: count }, (_, i) => {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.5;
      const speed = (0.55 + Math.random() * 0.85) * Math.min(h, 900) * 1.35;
      return { x: from.x * w, y: from.y * h, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, r: 4 + Math.random() ** 2 * 15, tone: TONES[i % TONES.length] };
    });
    for (const b of beads.current) {
      b.vy += 1500 * dt;
      b.vx *= 1 - 0.5 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      // One bounce off the bottom edge.
      if (b.y > h - b.r && b.vy > 0 && age.current < 2) {
        b.y = h - b.r;
        b.vy *= -0.45;
      }
      drawBead(g, b.x, b.y, b.r, b.tone);
    }
  }, playing);

  if (reduce || !playing || typeof document === "undefined") return null;
  return createPortal(<canvas ref={stage} aria-hidden className="pointer-events-none fixed inset-0 z-[90] size-full" />, document.body);
}
