"use client";
import * as React from "react";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { drawBead } from "@/lib/beads";
import { fade, palette, type Tone } from "@/lib/palette";
import { mulberry32 } from "@/lib/random";
import { useStage } from "@/hooks/useStage";
import type { Look } from "./looks";

interface Bit {
  x: number;
  y: number;
  r: number;
  tone: Tone;
  /** Where it drops from, and when. */
  fromX: number;
  fromY: number;
  delay: number;
  /** Pushed aside by the pointer. */
  ox: number;
  oy: number;
  vx: number;
  vy: number;
}

const DROP = 0.75;
const PILE = 1.05;

const smile = (u: number, v: number) =>
  Math.hypot(u - 0.27, v - 0.3) < 0.1 || Math.hypot(u - 0.73, v - 0.3) < 0.1 || (v > 0.56 && Math.abs(Math.hypot(u - 0.5, (v - 0.46) * 0.95) - 0.34) < 0.07);

/** Reads a letter shape: is there ink at (u, v), both 0 to 1? ":)" is drawn as a proper smile. */
function letterMask(text: string) {
  if (text === ":)") return smile;
  const n = 72;
  const c = document.createElement("canvas");
  c.width = c.height = n;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  const family = getComputedStyle(document.documentElement).getPropertyValue("--font-space-grotesk") || "sans-serif";
  g.font = `700 ${text.length > 1 ? 50 : 84}px ${family}`;
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  const m = g.measureText(text);
  g.fillText(text, n / 2, n / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
  const px = g.getImageData(0, 0, n, n).data;
  return (u: number, v: number) => u >= 0 && v >= 0 && u < 1 && v < 1 && px[(Math.floor(v * n) * n + Math.floor(u * n)) * 4 + 3] > 110;
}

/** A head and shoulders packed with beads, lit from the top left. */
function sculpt(w: number, h: number, look: Look, mark: string, seed: number): Bit[] {
  const rand = mulberry32(seed * 7919 + 13);
  const gap = Math.max(5, w / 34);
  const ink = letterMask(mark);
  const bits: Bit[] = [];
  for (let row = 0; row * gap * 0.87 < h + gap; row++) {
    for (let col = -1; col * gap < w + gap; col++) {
      const x = col * gap + (row % 2 ? gap / 2 : 0);
      const y = h - row * gap * 0.87;
      const u = x / w - 0.5;
      const v = y / h;
      const head = [u / 0.225, (v - 0.4) / 0.27];
      const chest = [u / 0.44, (v - 1.08) / 0.36];
      const inHead = head[0] ** 2 + head[1] ** 2 < 1;
      const inNeck = Math.abs(u) < 0.095 && v > 0.55 && v < 0.85;
      const inChest = chest[0] ** 2 + chest[1] ** 2 < 1;
      if (!inHead && !inNeck && !inChest) continue;
      const [nx, ny] = inHead ? head : inChest ? chest : [u / 0.095, 0.7];
      const light = Math.max(-1, Math.min(1, -nx * 0.75 - ny * 0.55 + (rand() - 0.5) * 0.35));
      const marked = inHead && ink((u + 0.17) / 0.34, (v - 0.2) / 0.4);
      bits.push({
        x, y,
        r: gap * (marked ? 0.54 : 0.44 + light * 0.08),
        tone: marked ? look.mark : look.body[light > 0.28 ? 0 : light > -0.38 ? 1 : 2],
        fromX: x + (rand() - 0.5) * w * 0.5,
        fromY: -gap - rand() * h * 0.5,
        delay: (row * gap * 0.87) / h * PILE + rand() * 0.16,
        ox: 0, oy: 0, vx: 0, vy: 0,
      });
    }
  }
  return bits;
}

const settle = (p: number) => {
  // Falls, lands, one small bounce.
  if (p < 0.72) return (p / 0.72) ** 2;
  const q = (p - 0.86) / 0.14;
  return 1 - 0.045 * (1 - q * q);
};

/**
 * A stand-in portrait: beads rain down and pile up into a figure, and part
 * around the pointer. It wears a question mark until there is a name, then initials.
 */
export function BeadPortrait({ look, mark, seed, active, className }: { look: Look; mark: string; seed: number; active: boolean; className?: string }) {
  const reduce = useReducedMotion();
  const age = React.useRef(0);
  const pointer = React.useRef<{ x: number; y: number } | null>(null);
  const scene = React.useRef<{ key: string; bits: Bit[] }>({ key: "", bits: [] });
  const [piling, setPiling] = React.useState(true);
  const [loose, setLoose] = React.useState(false);

  // Keep going a moment after the pointer leaves, so the beads can roll back.
  React.useEffect(() => {
    if (active) return setLoose(true);
    pointer.current = null;
    const id = setTimeout(() => setLoose(false), 1400);
    return () => clearTimeout(id);
  }, [active]);

  const stage = useStage((g, { w, h, dt }) => {
    const key = `${w}x${h}${mark}${look.band}`;
    if (scene.current.key !== key) scene.current = { key, bits: sculpt(w, h, look, mark, seed) };
    age.current += dt;
    if (piling && age.current > DROP + PILE + 0.2) setPiling(false);

    const wash = g.createLinearGradient(0, 0, w, h);
    wash.addColorStop(0, palette[look.back[0]]);
    wash.addColorStop(1, palette[look.back[1]]);
    g.fillStyle = wash;
    g.fillRect(0, 0, w, h);
    // Printed dots that swell away from the head.
    g.fillStyle = fade(look.body[0] === "white" ? palette.white : palette[look.body[1]], 0.2);
    g.beginPath();
    for (let ring = 6; ring < 22; ring++) {
      const n = 34;
      for (let i = 0; i < n; i++) {
        const a = ((i + (ring % 2) / 2) / n) * Math.PI * 2;
        const d = ring * w * 0.05;
        const x = w / 2 + Math.cos(a) * d, y = h * 0.42 + Math.sin(a) * d;
        const r = w * 0.0011 * ring;
        g.moveTo(x + r, y);
        g.arc(x, y, r, 0, Math.PI * 2);
      }
    }
    g.fill();

    const reach = w * 0.2;
    for (const b of scene.current.bits) {
      const p = reduce ? 1 : Math.max(0, Math.min(1, (age.current - b.delay) / DROP));
      if (p === 0) continue;
      if (dt && (loose || active)) {
        let tx = 0, ty = 0;
        if (pointer.current && p === 1) {
          const dx = b.x - pointer.current.x, dy = b.y - pointer.current.y;
          const d = Math.hypot(dx, dy) || 1;
          if (d < reach) {
            const push = (1 - d / reach) ** 1.5 * reach * 0.62;
            tx = (dx / d) * push;
            ty = (dy / d) * push;
          }
        }
        b.vx += ((tx - b.ox) * 210 - b.vx * 13) * dt;
        b.vy += ((ty - b.oy) * 210 - b.vy * 13) * dt;
        b.ox += b.vx * dt;
        b.oy += b.vy * dt;
      }
      drawBead(g, b.fromX + (b.x - b.fromX) * Math.min(1, p * 1.25) + b.ox, b.fromY + (b.y - b.fromY) * (p === 1 ? 1 : settle(p)) + b.oy, b.r, b.tone);
    }
  }, !reduce && (piling || loose || active));

  return (
    <canvas
      ref={stage}
      aria-hidden
      className={className}
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        const s = e.currentTarget.clientWidth / r.width;
        pointer.current = { x: (e.clientX - r.left) * s, y: (e.clientY - r.top) * s };
      }}
      onPointerLeave={() => { pointer.current = null; }}
    />
  );
}
