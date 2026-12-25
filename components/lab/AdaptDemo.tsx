"use client";
import * as React from "react";
import { FastForward, Play, RotateCcw } from "lucide-react";
import { TactileButton } from "@/components/motion/TactileButton";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { useStage } from "@/hooks/useStage";
import { drawBead } from "@/lib/beads";
import { fade, palette } from "@/lib/palette";
import { cn } from "@/lib/utils";
import { Evolution, POPULATION, START, TARGET_R, WORLD_H, WORLD_W, type Dart } from "./evolve";
import { usePlaying } from "./LabSection";

const TICKS_PER_SECOND = 125;
const SHOWN = 26; // generations in the little chart

/** Something in the world the visitor can move, by dragging or with the arrow keys. */
function Movable({ label, x, y, w, h, onMove, onDone, className, children }: {
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  onMove: (x: number, y: number) => void;
  onDone: () => void;
  className?: string;
  children?: React.ReactNode;
}) {
  const grab = React.useRef<{ dx: number; dy: number } | null>(null);
  const world = (e: React.PointerEvent) => {
    const r = e.currentTarget.parentElement!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * WORLD_W, y: ((e.clientY - r.top) / r.height) * WORLD_H };
  };
  const done = () => {
    if (grab.current) onDone();
    grab.current = null;
  };
  return (
    <button
      type="button"
      aria-label={`${label}. Drag it, or use the arrow keys.`}
      className={cn("absolute cursor-grab touch-none active:cursor-grabbing", className)}
      style={{ left: `${(x / WORLD_W) * 100}%`, top: `${(y / WORLD_H) * 100}%`, width: `${(w / WORLD_W) * 100}%`, height: `${(h / WORLD_H) * 100}%` }}
      onPointerDown={(e) => {
        const p = world(e);
        grab.current = { dx: p.x - x, dy: p.y - y };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (!grab.current) return;
        const p = world(e);
        onMove(p.x - grab.current.dx, p.y - grab.current.dy);
      }}
      onPointerUp={done}
      onPointerCancel={done}
      onKeyDown={(e) => {
        const d = { ArrowLeft: [-4, 0], ArrowRight: [4, 0], ArrowUp: [0, -4], ArrowDown: [0, 4] }[e.key];
        if (!d) return;
        e.preventDefault();
        onMove(x + d[0], y + d[1]);
        onDone();
      }}
    >
      {children}
    </button>
  );
}

/** Darts that nobody aims: each generation is bred from the ones that got closest. */
export function AdaptDemo() {
  const reduce = useReducedMotion();
  const [playing, setPlaying] = usePlaying(reduce);
  const [world] = React.useState(() => new Evolution());
  const [, redraw] = React.useReducer((n: number) => n + 1, 0);
  const carry = React.useRef(0);
  const bursts = React.useRef<{ x: number; y: number; age: number }[]>([]);
  const known = React.useRef(new WeakSet<Dart>());

  const stage = useStage((g, { w, h, dt, t }) => {
    carry.current += dt * TICKS_PER_SECOND;
    while (carry.current >= 1) {
      carry.current--;
      if (world.step()) redraw();
    }
    const k = w / WORLD_W;
    g.clearRect(0, 0, w, h);

    /* Faint grid */
    g.fillStyle = fade(palette.cobalt, 0.13);
    for (let x = 5; x < WORLD_W; x += 10) for (let y = 5; y < WORLD_H; y += 10) g.fillRect(x * k - 0.75, y * k - 0.75, 1.5, 1.5);

    /* Last generation's best route */
    const p = world.bestPath;
    if (p.length > 4) {
      g.strokeStyle = fade(palette.gold, 0.75);
      g.lineWidth = 2;
      g.setLineDash([2, 7]);
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(p[0] * k, p[1] * k);
      for (let i = 2; i < p.length; i += 4) g.lineTo(p[i] * k, p[i + 1] * k);
      g.stroke();
      g.setLineDash([]);
    }

    /* Trails and darts */
    g.lineJoin = "round";
    for (const d of world.darts) {
      const c = d.champion ? palette.amber : palette.azure;
      const n = d.trail.length;
      for (const [from, alpha, width] of [[0, 0.1, 1.2], [0.4, 0.2, 1.6], [0.7, 0.38, 2]] as const) {
        const a = Math.floor((n / 2) * from) * 2;
        if (n - a < 4) continue;
        g.strokeStyle = fade(c, alpha * (d.state === "crashed" ? 0.5 : 1));
        g.lineWidth = width;
        g.beginPath();
        g.moveTo(d.trail[a] * k, d.trail[a + 1] * k);
        for (let i = a + 2; i < n; i += 2) g.lineTo(d.trail[i] * k, d.trail[i + 1] * k);
        g.stroke();
      }
      if (d.state === "hit") {
        if (!known.current.has(d)) {
          known.current.add(d);
          bursts.current.push({ x: d.x, y: d.y, age: 0 });
        }
        continue;
      }
      const s = d.champion ? 6.4 : 5;
      g.save();
      g.translate(d.x * k, d.y * k);
      g.rotate(d.heading);
      g.fillStyle = d.state === "crashed" ? fade(palette.inkMuted, 0.35) : c;
      g.beginPath();
      g.moveTo(s * 1.35, 0);
      g.lineTo(-s, s * 0.78);
      g.lineTo(-s * 0.5, 0);
      g.lineTo(-s, -s * 0.78);
      g.fill();
      g.restore();
    }

    drawBead(g, START.x * k, START.y * k, 3.4 * k, "cobalt");

    /* Target: rings, then a splash for every dart that lands */
    const { x, y } = world.target;
    for (let i = 0; i < 2; i++) {
      const life = (t * 0.55 + i / 2) % 1;
      g.strokeStyle = fade(palette.gold, (1 - life) * 0.5);
      g.lineWidth = 2;
      g.beginPath();
      g.arc(x * k, y * k, (TARGET_R + life * 9) * k, 0, Math.PI * 2);
      g.stroke();
    }
    drawBead(g, x * k, y * k, TARGET_R * k * (1 + Math.min(0.25, bursts.current.length * 0.02)), "gold");
    bursts.current = bursts.current.filter((b) => (b.age += dt) < 0.5);
    for (const b of bursts.current) {
      g.strokeStyle = fade(palette.amber, 1 - b.age * 2);
      g.lineWidth = 1.6;
      g.beginPath();
      g.arc(b.x * k, b.y * k, (1 + b.age * 14) * k, 0, Math.PI * 2);
      g.stroke();
    }
  }, playing);

  const last = world.history.at(-1) ?? 0;
  const bars = world.history.slice(-SHOWN);
  const clampX = (v: number, w: number) => Math.min(WORLD_W - w - 2, Math.max(24, v));
  const clampY = (v: number, h: number) => Math.min(WORLD_H - h, Math.max(0, v));

  return (
    <div className="glass-strong grid gap-4 rounded-[2rem] p-4 sm:p-5">
      <div className="relative mx-auto aspect-[16/10] w-full max-w-[calc((100svh-19rem)*1.6)] overflow-hidden rounded-[1.4rem] bg-white ring-1 ring-cobalt/10 max-lg:max-w-none">
        {world.walls.map((wall, i) => (
          <Movable
            key={i}
            label={`Wall ${i + 1}`}
            {...wall}
            onMove={(x, y) => {
              wall.x = clampX(x, wall.w);
              wall.y = clampY(y, wall.h);
              redraw();
            }}
            onDone={redraw}
            className="grid place-items-center rounded-full bg-gradient-to-r from-cobalt-50 via-white to-cobalt-50 shadow-[0_14px_26px_-12px_rgb(0_98_155/0.55),inset_0_0_0_1px_rgb(0_98_155/0.18)]"
          >
            <span aria-hidden className="grid gap-1">
              {[0, 1, 2].map((d) => <span key={d} className="size-1 rounded-full bg-cobalt/40" />)}
            </span>
          </Movable>
        ))}
        <canvas ref={stage} role="img" aria-label="Darts flying from the left, around two walls, towards a target" className="pointer-events-none absolute inset-0 size-full" />
        <Movable
          label="Target"
          x={world.target.x - TARGET_R * 1.5}
          y={world.target.y - TARGET_R * 1.5}
          w={TARGET_R * 3}
          h={TARGET_R * 3}
          onMove={(x, y) => {
            world.target = { x: clampX(x + TARGET_R * 1.5, TARGET_R), y: Math.min(WORLD_H - TARGET_R, Math.max(TARGET_R, y + TARGET_R * 1.5)) };
            world.bestPath = [];
            redraw();
          }}
          onDone={redraw}
          className="rounded-full"
        />
        {!playing && (
          <div className="absolute inset-0 grid place-items-center bg-white/50">
            <TactileButton onClick={() => setPlaying(true)}><Play /> Start breeding</TactileButton>
          </div>
        )}
      </div>

      <div className="grid items-end gap-x-6 gap-y-4 sm:grid-cols-[auto_1fr_auto]">
        <div className="flex gap-6">
          <p className="text-sm text-ink-soft">
            <span className="block font-display text-4xl font-bold leading-none tabular-nums text-ink">{world.generation}</span> generation
          </p>
          <p className="text-sm text-ink-soft">
            <span className="block font-display text-4xl font-bold leading-none tabular-nums text-amber">{last}</span> of {POPULATION} hit it last time
          </p>
        </div>
        <div aria-hidden className="flex h-12 items-end gap-[3px] max-sm:hidden">
          {bars.map((v, i) => (
            <span key={world.history.length - bars.length + i} className="h-full min-w-0 max-w-2 flex-1 origin-bottom rounded-full bg-gradient-to-t from-amber to-gold" style={{ transform: `scaleY(${Math.max(0.05, v / POPULATION)})` }} />
          ))}
        </div>
        <div className="flex gap-2">
          <TactileButton
            size="sm"
            onClick={() => {
              setPlaying(true);
              world.skip(10);
              redraw();
            }}
          >
            <FastForward /> Skip 10
          </TactileButton>
          <TactileButton
            size="sm"
            variant="secondary"
            onClick={() => {
              world.restart();
              setPlaying(true);
              redraw();
            }}
          >
            <RotateCcw /> Start over
          </TactileButton>
        </div>
      </div>
    </div>
  );
}
