"use client";
import * as React from "react";
import { animate, motion, useMotionValue, useMotionValueEvent, useTransform, type MotionValue } from "motion/react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { EventCover } from "@/components/CoverArt";
import { ZoomThumb } from "@/components/events/EventCard";
import { AppLink } from "@/components/layout/PageTransition";
import { TactileButton } from "@/components/motion/TactileButton";
import { useEvents } from "@/hooks/useEvents";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { DRAG_ELASTIC, springs } from "@/lib/motion";
import { formatDate } from "@/lib/utils";
import type { CisEvent } from "@/types";

const TURN = 0.3; // radians between neighbours on the curve

/** One poster, bent around the viewer according to how far it is from the middle. */
function Poster({ event, index, x, step, flat }: { event: CisEvent; index: number; x: MotionValue<number>; step: number; flat: boolean }) {
  const away = useTransform(x, (v) => (v + index * step) / Math.max(1, step));
  const radius = step / TURN;
  const rotateY = useTransform(away, (d) => (flat ? 0 : (-d * TURN * 180) / Math.PI));
  const z = useTransform(away, (d) => (flat ? 0 : (1 - Math.cos(d * TURN)) * radius));
  const shift = useTransform(away, (d) => (flat ? 0 : Math.sin(d * TURN) * radius - d * step));
  return (
    <li style={{ width: step }} className="flex shrink-0 justify-center transform-3d">
      <motion.div style={{ rotateY, z, x: shift, width: step * 0.92 }} className="shrink-0">
        <AppLink
          href={`/events/${event.slug}`}
          draggable={false}
          className="group relative block aspect-[4/5] overflow-hidden rounded-[2rem] bg-white shadow-[0_34px_60px_-30px_rgb(0_58_99/0.6)] ring-1 ring-white"
        >
          <ZoomThumb className="absolute inset-0"><EventCover event={event} /></ZoomThumb>
          <div className="glass-strong absolute inset-x-3 bottom-3 rounded-[1.4rem] p-4 sm:p-5">
            <p className="text-sm text-ink-soft">{formatDate(event.startsAt, { month: "long", year: "numeric" })}{event.attendance ? `, ${event.attendance} came` : ""}</p>
            <h3 className="mt-1 text-xl font-bold leading-[1.08] text-ink sm:text-2xl">{event.title}</h3>
            <p className="mt-3 flex items-center gap-1.5 text-sm font-semibold text-cobalt">
              See the recap <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
            </p>
          </div>
        </AppLink>
      </motion.div>
    </li>
  );
}

/** Past events on a curved wall you can throw left and right. Pulls back like elastic at both ends. */
export function RecapReel() {
  const { events } = useEvents();
  const reduce = useReducedMotion();
  const past = events.filter((e) => e.status === "past").sort((a, b) => +new Date(b.startsAt) - +new Date(a.startsAt));
  const box = React.useRef<HTMLDivElement>(null);
  const [step, setStep] = React.useState(400);
  const [at, setAt] = React.useState(0);
  const x = useMotionValue(0);
  const last = Math.max(0, past.length - 1);

  React.useEffect(() => {
    const measure = () => setStep(Math.round(Math.min(430, (box.current?.offsetWidth ?? 1200) * 0.8, Math.max(300, window.innerHeight * 0.62))));
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);
  // Open on the second poster where there is room to see both neighbours.
  React.useEffect(() => {
    x.set(window.innerWidth >= 768 && last > 1 ? -step : 0);
  }, [step, last, x]);
  useMotionValueEvent(x, "change", (v) => setAt(Math.min(last, Math.max(0, Math.round(-v / step)))));

  const go = (i: number) => {
    const to = -Math.min(last, Math.max(0, i)) * step;
    if (reduce) x.set(to);
    else animate(x, to, springs.settle);
  };
  const thrown = React.useRef(false);
  if (past.length === 0) return null;

  return (
    <section id="recaps" data-cue="recaps" aria-labelledby="recaps-title" className="relative py-[14svh]">
      <div data-fade>
        <div className="mx-auto flex max-w-[84rem] flex-wrap items-end justify-between gap-6 px-5 sm:px-8">
          <div className="halo">
            <h2 id="recaps-title" className="text-[clamp(2.6rem,7vw,6rem)] font-bold leading-[0.9] tracking-[-0.055em] text-ink">Already happened</h2>
            <p className="mt-4 text-base text-ink-soft sm:text-lg">Drag the posters, or pick one to see how it went.</p>
          </div>
          <div className="flex gap-2">
            <TactileButton size="icon" variant="secondary" aria-label="Previous event" className="size-13" disabled={at === 0} onClick={() => go(at - 1)}><ArrowLeft /></TactileButton>
            <TactileButton size="icon" variant="secondary" aria-label="Next event" className="size-13" disabled={at === last} onClick={() => go(at + 1)}><ArrowRight /></TactileButton>
          </div>
        </div>

        <div ref={box} className="mt-12 perspective-[1500px]">
          <motion.ul
            drag="x"
            style={{ x, marginLeft: `calc(50% - ${step * 0.46}px)` }}
            dragConstraints={{ left: -last * step, right: 0 }}
            dragElastic={DRAG_ELASTIC}
            dragTransition={{ power: 0.28, timeConstant: 170, bounceStiffness: 260, bounceDamping: 26, modifyTarget: (v) => Math.round(v / step) * step }}
            onDragStart={() => (thrown.current = true)}
            onClickCapture={(e) => {
              if (!thrown.current) return;
              e.preventDefault(); // letting go of a drag is not a click
              e.stopPropagation();
              thrown.current = false;
            }}
            onPointerDownCapture={() => (thrown.current = false)}
            onFocusCapture={(e) => {
              const i = [...e.currentTarget.children].findIndex((li) => li.contains(e.target));
              if (i >= 0 && (e.target as Element).matches(":focus-visible")) go(i);
            }}
            className="flex w-max cursor-grab touch-pan-y transform-3d active:cursor-grabbing"
          >
            {past.map((e, i) => <Poster key={e.id} event={e} index={i} x={x} step={step} flat={reduce} />)}
          </motion.ul>
        </div>
      </div>
    </section>
  );
}
