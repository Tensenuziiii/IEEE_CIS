"use client";
import * as React from "react";
import { useInView } from "motion/react";
import { Play, RotateCcw } from "lucide-react";
import { ElasticToggle } from "@/components/motion/ElasticToggle";
import { TactileButton } from "@/components/motion/TactileButton";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { useStage } from "@/hooks/useStage";
import { drawBead } from "@/lib/beads";
import { fade, palette } from "@/lib/palette";
import { cn } from "@/lib/utils";
import { usePlaying } from "./LabSection";
import { FIELD, LESSONS, MASK, PEEK, PEEKS, type Dot, type FromLearner, type Lesson, type ToLearner } from "./lessons";

/** The word the network is asked to copy, as a small black and white picture. */
function letters(text: string) {
  const c = document.createElement("canvas");
  c.width = c.height = MASK;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  const family = getComputedStyle(document.documentElement).getPropertyValue("--font-space-grotesk") || "sans-serif";
  g.font = `700 60px ${family}, sans-serif`;
  const m = g.measureText(text);
  const width = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
  const height = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
  g.setTransform((MASK * 0.86) / width, 0, 0, (MASK * 0.54) / height, MASK * 0.07, MASK * 0.77);
  g.fillText(text, m.actualBoundingBoxLeft, -m.actualBoundingBoxDescent);
  const px = g.getImageData(0, 0, MASK, MASK).data;
  return new Uint8Array(MASK * MASK).map((_, i) => px[i * 4 + 3]);
}

/** 24 of the network's neurons, each drawn as the pattern it responds to. */
function drawNeurons(canvas: HTMLCanvasElement | null, values: Uint8Array) {
  const g = canvas?.getContext("2d");
  if (!canvas || !g) return;
  const cols = 6, gap = 3, step = PEEK + gap;
  const rows = PEEKS / cols;
  if (canvas.width !== cols * step - gap) {
    canvas.width = cols * step - gap;
    canvas.height = rows * step - gap;
  }
  const img = g.createImageData(PEEK, PEEK);
  for (let k = 0; k < PEEKS; k++) {
    for (let i = 0; i < PEEK * PEEK; i++) {
      const v = values[k * PEEK * PEEK + i] / 127.5 - 1; // −1 amber … 0 white … 1 cobalt
      const a = Math.abs(v);
      const [r, gr, b] = v > 0 ? [0, 98, 155] : [240, 150, 30];
      img.data.set([255 + (r - 255) * a, 255 + (gr - 255) * a, 255 + (b - 255) * a, 255], i * 4);
    }
    g.putImageData(img, (k % cols) * step, Math.floor(k / cols) * step);
  }
}

/** A real neural network learning to draw, live, in the visitor's browser. */
export function LearnDemo() {
  const reduce = useReducedMotion();
  const [playing, setPlaying] = usePlaying(reduce);
  const [lesson, setLesson] = React.useState<Lesson>("CIS");
  const [blue, setBlue] = React.useState(false);
  const [dots, setDots] = React.useState<Dot[]>([]);
  const [worker, setWorker] = React.useState<Worker | null>(null);
  const [stats, setStats] = React.useState({ round: 0, wrong: 50, size: 0 });

  const box = React.useRef<HTMLDivElement>(null);
  const near = useInView(box, { once: true, margin: "200px" });
  const seen = useInView(box, { amount: 0.3 });
  const neurons = React.useRef<HTMLCanvasElement>(null);
  const belief = React.useRef({ now: new Float32Array(FIELD * FIELD).fill(0.5), next: null as Uint8Array | null, moving: true });

  const tell = (w: Worker | null, m: ToLearner) => w?.postMessage(m);

  React.useEffect(() => {
    if (!near) return;
    const w = new Worker(new URL("./learner.worker.ts", import.meta.url), { type: "module" });
    w.onmessage = ({ data }: MessageEvent<FromLearner>) => {
      belief.current.next = data.field;
      belief.current.moving = true;
      drawNeurons(neurons.current, data.neurons);
      setStats({ round: data.round, wrong: Math.round(data.wrong * 100), size: data.size });
    };
    setWorker(w);
    return () => {
      w.terminate();
      setWorker(null);
    };
  }, [near]);

  React.useEffect(() => {
    let alive = true;
    // Wait for the real typeface, so the network learns the right letters.
    document.fonts.ready.then(() => alive && tell(worker, { type: "lesson", lesson, mask: lesson === "CIS" ? letters("CIS") : undefined }));
    return () => {
      alive = false;
    };
  }, [worker, lesson]);
  React.useEffect(() => tell(worker, { type: "dots", dots }), [worker, dots]);
  React.useEffect(() => tell(worker, { type: "run", on: playing && seen }), [worker, playing, seen]);
  React.useEffect(() => {
    belief.current.moving = true;
  }, [dots]);

  const board = useStage((g, { w, h, dt, t }) => {
    const b = belief.current;
    if (!b.moving && dt > 0) return;
    let change = 0;
    if (b.next) {
      const k = 1 - Math.exp(-dt * 11);
      for (let i = 0; i < b.now.length; i++) {
        const d = b.next[i] / 255 - b.now[i];
        b.now[i] += d * k;
        change = Math.max(change, Math.abs(d));
      }
    }
    b.moving = change > 0.004 || t < 0.5;

    g.clearRect(0, 0, w, h);
    const cell = w / FIELD;
    // Halftone: the surer the network is about a spot, the bigger the dot.
    for (const [tone, sign, most] of [[palette.gold, -1, 0.52], [palette.azure, 1, 0.94], [palette.cobalt, 1, 0.94]] as const) {
      const deep = tone === palette.cobalt;
      g.fillStyle = tone;
      g.beginPath();
      for (let r = 0; r < FIELD; r++) {
        for (let c = 0; c < FIELD; c++) {
          const sure = (b.now[r * FIELD + c] - 0.5) * 2 * sign;
          if (sure <= 0.04 || (sign > 0 && deep !== sure > 0.8)) continue;
          const rad = (cell / 2) * most * Math.sqrt(sure);
          const x = (c + 0.5) * cell, y = (r + 0.5) * cell;
          g.moveTo(x + rad, y);
          g.arc(x, y, rad, 0, Math.PI * 2);
        }
      }
      g.fill();
    }
    for (const d of dots) {
      const x = ((d.x + 1) / 2) * w, y = ((1 - d.y) / 2) * h;
      g.fillStyle = fade(palette.white, 0.95);
      g.beginPath();
      g.arc(x, y, 10.5, 0, Math.PI * 2);
      g.fill();
      drawBead(g, x, y, 8, d.blue ? "cobalt" : "gold");
    }
  });

  const add = (e: React.PointerEvent | React.MouseEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 2 - 1, y = 1 - ((e.clientY - r.top) / r.height) * 2;
    setDots((all) => (all.some((d) => Math.hypot(d.x - x, d.y - y) < 0.1) ? all : [...all, { x, y, blue }].slice(-40)));
  };
  const painting = React.useRef(false);

  return (
    <div ref={box} className="glass-strong grid gap-5 rounded-[2rem] p-4 sm:grid-cols-[minmax(0,1fr)_12.5rem] sm:p-5">
      <div className="relative mx-auto aspect-square w-full max-w-[min(100%,calc(100svh-15rem))] overflow-hidden rounded-[1.4rem] bg-white ring-1 ring-cobalt/10">
        <canvas
          ref={board}
          role="img"
          aria-label={`The network's drawing of ${lesson === "CIS" ? "the letters CIS" : lesson.toLowerCase()}`}
          className="absolute inset-0 size-full cursor-crosshair touch-pan-y"
          onPointerDown={(e) => {
            if (e.pointerType !== "mouse") return;
            painting.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            add(e);
          }}
          onPointerMove={(e) => painting.current && add(e)}
          onPointerUp={() => (painting.current = false)}
          onPointerCancel={() => (painting.current = false)}
          onClick={(e) => (e.nativeEvent as PointerEvent).pointerType !== "mouse" && add(e)}
        />
        {!playing && (
          <div className="absolute inset-0 grid place-items-center bg-white/60">
            <TactileButton onClick={() => setPlaying(true)}><Play /> Start learning</TactileButton>
          </div>
        )}
      </div>

      <div className="flex min-w-0 flex-col justify-between gap-4">
        <ElasticToggle id="lesson" size="sm" options={LESSONS} value={lesson} onChange={setLesson} className="self-start sm:-mx-1" />

        <div className="flex gap-6 sm:block">
          <p className="font-display text-4xl font-bold leading-none tabular-nums text-ink">{stats.round.toLocaleString("en-IN")}</p>
          <p className="text-sm leading-snug text-ink-soft sm:mt-1.5">
            rounds of practice, still wrong about <strong className="font-semibold tabular-nums text-cobalt">{stats.wrong}%</strong> of dots
          </p>
        </div>

        <div className="hidden sm:block">
          <canvas ref={neurons} aria-hidden className="w-full rounded-lg" />
          <p className="mt-1.5 text-xs leading-snug text-ink-muted">What 24 of its neurons see</p>
        </div>

        <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-stretch">
          <div className="flex items-center gap-2" role="radiogroup" aria-label="Colour of the dots you add">
            {[false, true].map((b) => (
              <button
                key={String(b)}
                type="button"
                role="radio"
                aria-checked={blue === b}
                aria-label={b ? "Blue dots" : "Amber dots"}
                onClick={() => setBlue(b)}
                className={cn("grid size-10 place-items-center rounded-full ring-2 transition-shadow", blue === b ? "ring-ink" : "ring-transparent hover:ring-ink/20")}
              >
                <span className={cn("size-7 rounded-full shadow-inner", b ? "bg-[radial-gradient(circle_at_34%_30%,#7cc4ec,#00629b_48%,#043a5c)]" : "bg-[radial-gradient(circle_at_34%_30%,#ffe0a8,#f59e0b_48%,#a45506)]")} />
              </button>
            ))}
            <span className="text-xs leading-tight text-ink-muted">Tap the board<br />to add dots</span>
          </div>
          <TactileButton
            variant="secondary"
            size="sm"
            onClick={() => {
              setDots([]);
              setPlaying(true);
              tell(worker, { type: "restart" });
            }}
          >
            <RotateCcw /> Start over
          </TactileButton>
        </div>
      </div>
    </div>
  );
}
