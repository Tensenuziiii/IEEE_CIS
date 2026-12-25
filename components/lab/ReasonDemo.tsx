"use client";
import * as React from "react";
import { MoveLeft, MoveRight, Play } from "lucide-react";
import { TactileButton } from "@/components/motion/TactileButton";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { useStage } from "@/hooks/useStage";
import { drawBead } from "@/lib/beads";
import { fade, mix, palette } from "@/lib/palette";
import { cn } from "@/lib/utils";
import { CartPole, LENGTH, RULES, TERMS, TRACK } from "./fuzzy";
import { usePlaying } from "./LabSection";

const LEAN_WORDS = ["falling left", "leaning left", "upright", "leaning right", "falling right"];
const SWING_WORDS = ["swinging hard left", "swinging left", "steady", "swinging right", "swinging hard right"];
const PUSH_WORDS = ["push hard left", "push left a little", "wait", "push right a little", "push hard right"];
/** Middle and half-width of each idea's soft wedge above the cart, in radians. */
const WEDGES = [[-0.82, 0.42], [-0.36, 0.34], [0, 0.26], [0.36, 0.34], [0.82, 0.42]] as const;
const PHYSICS = 1 / 240;

/** A pole on a cart, kept upright by 25 plain-language rules. Visitors can shove it. */
export function ReasonDemo() {
  const reduce = useReducedMotion();
  const [playing, setPlaying] = usePlaying(reduce);
  const [rulesOn, setRulesOn] = React.useState(true);
  const [sim] = React.useState(() => new CartPole());
  const view = React.useRef({ carry: 0, trail: [] as number[], scale: 100, floor: 200, mid: 300, said: 0, auto: 1.4 });
  const cells = React.useRef<(HTMLSpanElement | null)[]>([]);
  const says = React.useRef<HTMLParagraphElement>(null);
  const holding = React.useRef(false);

  React.useEffect(() => {
    sim.rulesOn = rulesOn;
  }, [sim, rulesOn]);

  const shove = (dir: 1 | -1) => {
    setPlaying(true);
    if (sim.fallen) sim.reset();
    view.current.auto = 1e9; // the visitor has taken over
    sim.shove(dir * 2.1);
  };

  const stage = useStage((g, { w, h, dt, t }) => {
    const v = view.current;
    v.carry += dt;
    if (v.auto < t && !holding.current) {
      sim.shove((Math.random() < 0.5 ? -1 : 1) * (1.2 + Math.random())); // a nudge now and then keeps it interesting
      v.auto = t + 3.4;
    }
    while (v.carry >= PHYSICS) {
      sim.step(PHYSICS);
      v.carry -= PHYSICS;
      if (sim.fallen > 1.5) {
        sim.reset();
        v.trail.length = 0;
        if (!sim.rulesOn) setRulesOn(true);
      }
    }

    v.scale = Math.min(w / (TRACK * 2 + 1), (h * 0.76) / (LENGTH + 0.18));
    v.mid = w / 2;
    v.floor = h * 0.84;
    const s = v.scale;
    const px = v.mid + sim.x * s, py = v.floor - s * 0.17;
    const tx = px + Math.sin(sim.angle) * LENGTH * s, ty = py - Math.cos(sim.angle) * LENGTH * s;
    g.clearRect(0, 0, w, h);

    /* What it believes about the lean: five soft wedges, brighter when truer */
    const { lean, fire, push } = sim.thought;
    const up = sim.rulesOn && !sim.fallen;
    WEDGES.forEach(([mid, half], i) => {
      const a = up ? lean[i] : 0;
      g.fillStyle = fade(i === 2 ? palette.azure : palette.gold, 0.07 + a * 0.4);
      g.beginPath();
      g.moveTo(px, py);
      g.arc(px, py, LENGTH * s * 0.8, mid - half - Math.PI / 2, mid + half - Math.PI / 2);
      g.closePath();
      g.fill();
    });

    /* Track */
    g.lineCap = "round";
    g.strokeStyle = fade(palette.cobalt, 0.16);
    g.lineWidth = 6;
    const end = (TRACK + 0.38) * s;
    g.beginPath();
    g.moveTo(v.mid - end, v.floor + 9);
    g.lineTo(v.mid + end, v.floor + 9);
    g.stroke();

    /* The push */
    if (up && Math.abs(push) > 0.03) {
      const dir = Math.sign(push), len = Math.min(1, Math.abs(push)) * s * 0.75;
      g.strokeStyle = palette.gold;
      g.lineWidth = 5;
      const from = px + dir * s * 0.34, to = from + dir * len, y = v.floor - s * 0.08;
      g.beginPath();
      g.moveTo(from, y);
      g.lineTo(to, y);
      g.moveTo(to - dir * 8, y - 7);
      g.lineTo(to, y);
      g.lineTo(to - dir * 8, y + 7);
      g.stroke();
    }

    /* Tip trail */
    v.trail.push(tx, ty);
    if (v.trail.length > 90) v.trail.splice(0, 2);
    for (let i = 2; i < v.trail.length; i += 2) {
      g.strokeStyle = fade(palette.gold, (i / v.trail.length) * 0.4);
      g.lineWidth = (i / v.trail.length) * 7;
      g.beginPath();
      g.moveTo(v.trail[i - 2], v.trail[i - 1]);
      g.lineTo(v.trail[i], v.trail[i + 1]);
      g.stroke();
    }

    /* Cart */
    const cw = s * 0.56, ch = s * 0.2;
    for (const k of [-0.32, 0.32]) drawBead(g, px + k * cw, v.floor, s * 0.075, "ink");
    const body = g.createLinearGradient(0, py - ch / 2, 0, py + ch);
    body.addColorStop(0, palette.azure);
    body.addColorStop(1, palette.cobalt);
    g.fillStyle = body;
    g.beginPath();
    g.roundRect(px - cw / 2, py - ch / 2, cw, ch, ch * 0.42);
    g.fill();

    /* Pole */
    const pole = g.createLinearGradient(px, py, tx, ty);
    pole.addColorStop(0, palette.ink);
    pole.addColorStop(1, mix(palette.cobalt, palette.white, 0.1));
    g.strokeStyle = pole;
    g.lineWidth = Math.max(5, s * 0.055);
    g.beginPath();
    g.moveTo(px, py);
    g.lineTo(tx, ty);
    g.stroke();
    drawBead(g, px, py, s * 0.06, "white");
    drawBead(g, tx, ty, s * 0.135, "gold");

    /* The 25 rules, and the loudest one in words */
    let best = 0, bi = 2, bj = 2;
    fire.forEach((row, i) =>
      row.forEach((f, j) => {
        const on = up ? f : 0;
        const el = cells.current[i * 5 + j];
        if (el) el.style.opacity = on.toFixed(2);
        if (on > best) [best, bi, bj] = [on, i, j];
      }),
    );
    if (says.current && (t - v.said > 0.22 || dt === 0)) {
      v.said = t;
      says.current.textContent = !up ? (sim.fallen ? "It fell. Here comes another try." : "No rules, no reasoning. Watch it fall.") : `If ${LEAN_WORDS[bi]} and ${SWING_WORDS[bj]}, ${PUSH_WORDS[RULES[bi][bj]]}.`;
    }
  }, playing);

  const pullTo = (e: React.PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    sim.pull = Math.max(-TRACK - 0.6, Math.min(TRACK + 0.6, (e.clientX - r.left - view.current.mid) / view.current.scale));
  };
  const letGo = () => {
    holding.current = false;
    sim.pull = null;
  };

  return (
    <div className="glass-strong grid gap-4 rounded-[2rem] p-4 sm:p-5">
      <div className="relative overflow-hidden rounded-[1.4rem] bg-white ring-1 ring-cobalt/10">
        <canvas
          ref={stage}
          role="img"
          aria-label="A cart rolling left and right to keep a pole balanced"
          className="block aspect-[16/11] w-full cursor-grab sm:aspect-auto sm:h-[min(20rem,calc(100svh-24rem))] sm:min-h-56 touch-pan-y active:cursor-grabbing"
          onPointerDown={(e) => {
            if (!playing || sim.fallen) return;
            holding.current = true;
            view.current.auto = 1e9;
            e.currentTarget.setPointerCapture(e.pointerId);
            pullTo(e);
          }}
          onPointerMove={(e) => holding.current && pullTo(e)}
          onPointerUp={letGo}
          onPointerCancel={letGo}
        />
        {!playing && (
          <div className="absolute inset-0 grid place-items-center bg-white/50">
            <TactileButton onClick={() => setPlaying(true)}><Play /> Start balancing</TactileButton>
          </div>
        )}
      </div>

      <div className="grid items-center gap-x-6 gap-y-4 sm:grid-cols-[11.5rem_1fr]">
        <div aria-hidden className="grid grid-cols-5 gap-1 max-sm:hidden">
          {RULES.flatMap((row, i) =>
            row.map((push, j) => (
              <span key={`${i}${j}`} title={`Lean ${TERMS[i]}, swing ${TERMS[j]}`} className="relative grid aspect-square place-items-center rounded-lg bg-cobalt-50 text-cobalt">
                <span
                  ref={(el) => {
                    cells.current[i * 5 + j] = el;
                  }}
                  className="absolute inset-0 rounded-lg bg-gradient-to-br from-gold to-amber opacity-0 shadow-[0_4px_12px_-2px_rgb(217_119_6/0.6)]"
                />
                <svg viewBox="-12 -12 24 24" className="relative size-4" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                  {push === 2 ? <circle r="1.6" fill="currentColor" stroke="none" /> : (
                    <g transform={push < 2 ? "scale(-1 1)" : undefined}>
                      <path d={push === 1 || push === 3 ? "M-3 -5 L2 0 L-3 5" : "M-7 -5 L-2 0 L-7 5 M1 -5 L6 0 L1 5"} />
                    </g>
                  )}
                </svg>
              </span>
            )),
          )}
        </div>
        <div>
          <p ref={says} className="min-h-[3.3em] font-display text-lg font-semibold leading-snug text-ink sm:text-xl">If upright and steady, wait.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <TactileButton size="sm" onClick={() => shove(-1)}><MoveLeft /> Shove</TactileButton>
            <TactileButton size="sm" onClick={() => shove(1)}>Shove <MoveRight /></TactileButton>
            <button
              type="button"
              role="switch"
              aria-checked={rulesOn}
              onClick={() => setRulesOn((v) => !v)}
              className="inline-flex h-9 items-center gap-2 rounded-full px-3 text-sm font-medium text-ink-soft ring-1 ring-ink/10 hover:bg-white"
            >
              <span className={cn("relative h-5 w-8 rounded-full transition-colors", rulesOn ? "bg-cobalt" : "bg-ink/25")}>
                <span className={cn("absolute left-0.5 top-0.5 size-4 rounded-full bg-white shadow transition-transform", rulesOn && "translate-x-3")} />
              </span>
              Rules {rulesOn ? "on" : "off"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
