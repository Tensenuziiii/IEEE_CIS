"use client";
import * as React from "react";
import { motion, useScroll, useTransform, type MotionValue } from "motion/react";
import { ArrowDown, ArrowRight } from "lucide-react";
import { RollingNumber } from "@/components/motion/RollingNumber";
import { TactileButton } from "@/components/motion/TactileButton";
import { nextUp, useEvents } from "@/hooks/useEvents";
import { useCountdown } from "@/hooks/useCountdown";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { ease, settleContainer, settleItem } from "@/lib/motion";
import { headlineStats } from "@/lib/stats";
import { cn, formatDate } from "@/lib/utils";
import { useUIStore } from "@/store/useUIStore";
import type { CisEvent } from "@/types";

/* ───────────── headline ───────────── */
const LINES = ["Come", "build a", "brain."];

/** Letters rise out of their own line, one after another. */
function RisingLine({ text, delay }: { text: string; delay: number }) {
  return (
    <span className="-mb-[0.16em] block overflow-hidden pb-[0.16em] pr-[0.08em]">
      {[...text].map((c, i) => (
        <motion.span
          key={i}
          className="inline-block whitespace-pre will-change-transform"
          initial={{ y: "112%", rotate: 7 }}
          animate={{ y: "0%", rotate: 0 }}
          transition={{ duration: 0.95, ease: ease.out, delay: delay + i * 0.032 }}
        >
          {c}
        </motion.span>
      ))}
    </span>
  );
}

/* ───────────── statement ───────────── */
const STATEMENT: { text: string; tone?: string }[] = [
  { text: "Computational intelligence is how machines" },
  { text: "learn like brains,", tone: "text-cobalt" },
  { text: "reason like people", tone: "text-azure" },
  { text: "and" },
  { text: "adapt like nature.", tone: "text-amber" },
];
const WORDS = STATEMENT.flatMap((s) => s.text.split(" ").map((word) => ({ word, tone: s.tone })));

function LitWord({ word, tone, progress, at }: { word: string; tone?: string; progress: MotionValue<number>; at: number }) {
  const opacity = useTransform(progress, [at - 0.012, at + 0.02], [0.13, 1]);
  return (
    <motion.span style={{ opacity }} className={cn("mr-[0.24em] inline-block", tone)}>
      {word}
    </motion.span>
  );
}

/* ───────────── strip along the bottom of the first screen ───────────── */
function NextUpStrip({ event, events }: { event: CisEvent; events: CisEvent[] }) {
  const left = useCountdown(event.startsAt);
  const stats = headlineStats(events);
  return (
    <motion.div
      variants={settleContainer(0.06, 0.9)}
      initial="hidden"
      animate="show"
      className="glass flex items-center justify-between gap-x-4 rounded-3xl px-5 py-3.5 sm:gap-x-10 sm:px-7 sm:py-4"
    >
      <motion.div variants={settleItem} className="min-w-0">
        <p className="text-xs font-medium text-ink-muted">Next up, {formatDate(event.startsAt, { day: "numeric", month: "long" })}</p>
        <p className="truncate font-display text-lg font-bold leading-tight text-ink">{event.title}</p>
      </motion.div>
      <motion.div variants={settleItem} className="flex shrink-0 items-end gap-2 font-display text-xl font-bold leading-none text-cobalt sm:gap-4 sm:text-[1.7rem]" role="timer" aria-label="Time until the next event">
        {(["days", "hours", "minutes", "seconds"] as const).map((k) => (
          <span key={k} className={cn("flex items-baseline gap-0.5 sm:gap-1", k === "seconds" && "max-sm:hidden")}>
            <RollingNumber value={left?.[k] ?? 0} pad={2} />
            <span className="font-sans text-xs font-medium text-ink-muted">{{ days: "d", hours: "h", minutes: "m", seconds: "s" }[k]}</span>
          </span>
        ))}
      </motion.div>
      {stats.map((s, i) => (
        <motion.div key={s.label} variants={settleItem} className={cn("hidden items-baseline gap-2 whitespace-nowrap", i === 0 ? "lg:flex" : "xl:flex")}>
          <RollingNumber value={s.value} className="font-display text-[1.7rem] font-bold leading-none text-ink" />
          <span className="text-sm text-ink-soft">{s.label}</span>
        </motion.div>
      ))}
    </motion.div>
  );
}

/**
 * First screen and the dive that follows it. The section is tall; its content
 * is pinned while the scroll position flies the camera into the brain and
 * lights up the statement word by word. The headline sits *behind* the 3D
 * canvas (-z-15 vs -z-10), so beads pass in front of the letters.
 */
export function Hero() {
  const track = React.useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { events } = useEvents();
  const openRegistration = useUIStore((s) => s.openRegistration);
  const next = nextUp(events);

  const { scrollYProgress: p } = useScroll({ target: track, offset: ["start start", "end end"] });
  const headX = useTransform(p, [0, 0.26], ["0%", "-9%"]);
  const headFade = useTransform(p, [0.1, 0.27], [1, 0]);
  const introY = useTransform(p, [0, 0.2], [0, -90]);
  const introFade = useTransform(p, [0.04, 0.17], [1, 0]);
  const introOff = useTransform(p, (v) => (v > 0.17 ? "none" : "auto"));
  const sayFade = useTransform(p, [0.44, 0.54], [0, 1]);
  const sayScale = useTransform(p, [0.44, 0.62], [0.94, 1]);

  return (
    <section ref={track} aria-label="Welcome" className="relative motion-safe:h-[360svh]">
      {/* Where the swarm is a brain, where it swallows the camera, and where it is a calm field behind the text. */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div data-cue="hero" className="absolute inset-x-0 top-0 h-[118svh] motion-reduce:h-[100svh]" />
        {!reduce && <div data-cue="dive" className="absolute inset-x-0 top-[118svh] h-[74svh]" />}
        <div data-cue="statement" className="absolute inset-x-0 bottom-0 top-[192svh] motion-reduce:top-[100svh]" />
      </div>

      {/* Headline, behind the beads */}
      <div data-fade className="pointer-events-none absolute inset-0 -z-[15]">
        <div className="top-0 h-[100svh] overflow-hidden motion-safe:sticky">
          <motion.h1
            aria-label="Come build a brain."
            key={`title-${reduce}`}
            style={reduce ? undefined : { x: headX, opacity: headFade }}
            className="mx-auto flex h-full max-w-[84rem] flex-col justify-end px-5 pb-[19.4rem] text-[clamp(3.6rem,min(23vw,12svh),8rem)] font-bold leading-[0.84] tracking-[-0.065em] text-ink sm:px-8 sm:pb-[22.5rem] portrait:[@media(max-height:720px)]:pb-[12.6rem] wide:justify-start wide:pb-0 wide:pt-[max(14.5svh,4.6rem)] wide:text-[clamp(2.75rem,min(12.4vw,19.5svh,33.9svh_-_7.9rem),13rem)]"
          >
            {LINES.map((l, i) => (
              <RisingLine key={l} text={l} delay={0.1 + i * 0.12} />
            ))}
          </motion.h1>
        </div>
      </div>

      {/* Everything readable and clickable, in front */}
      <div data-fade className="motion-safe:sticky motion-safe:top-0 motion-safe:h-[100svh]">
        <motion.div
          key={`intro-${reduce}`}
          style={reduce ? undefined : { y: introY, opacity: introFade, pointerEvents: introOff }}
          className="mx-auto flex h-[100svh] max-w-[84rem] flex-col justify-end px-5 pb-6 sm:px-8 sm:pb-8"
        >
          <motion.div variants={settleContainer(0.09, 0.55)} initial="hidden" animate="show" className="max-w-md">
            <motion.p variants={settleItem} className="text-base leading-relaxed text-ink-soft sm:text-lg wide:[@media(max-height:36rem)]:hidden portrait:[@media(max-height:720px)]:hidden">
              A student chapter for neural networks, fuzzy systems and evolutionary computation. You learn them here by making things that work.
            </motion.p>
            <motion.div variants={settleItem} className="mt-6 flex gap-2.5 sm:gap-3">
              <TactileButton magnetic size="lg" className="max-sm:px-5" onClick={() => openRegistration(next ?? null)}>
                {next ? "Save my seat" : "Join / Save profile"}
              </TactileButton>
              <TactileButton magnetic size="lg" variant="secondary" href="/events" className="max-sm:px-5">
                See what&apos;s on <ArrowRight />
              </TactileButton>
            </motion.div>
          </motion.div>
          <div className="mt-5 sm:mt-8">{next && <NextUpStrip event={next} events={events} />}</div>
        </motion.div>
        {!reduce && (
          <motion.p style={{ opacity: introFade }} aria-hidden className="absolute bottom-40 right-8 hidden items-center gap-2 text-sm font-medium text-ink-soft lg:flex lg:[@media(max-height:46rem)]:hidden">
            Scroll to go inside
            <span className="grid size-9 place-items-center rounded-full bg-white/80 text-cobalt ring-1 ring-cobalt/15"><ArrowDown className="size-4 animate-nudge" /></span>
          </motion.p>
        )}

        <motion.div
          key={`statement-${reduce}`}
          style={reduce ? undefined : { opacity: sayFade, scale: sayScale }}
          className="grid place-items-center px-5 motion-reduce:py-24 motion-safe:pointer-events-none motion-safe:absolute motion-safe:inset-0 sm:px-8"
        >
          <p className="halo max-w-[17ch] font-display text-[clamp(2.1rem,min(6.1vw,10svh),5.6rem)] font-bold leading-[1.02] tracking-[-0.04em] text-ink">
            {WORDS.map((w, i) =>
              reduce ? (
                <span key={i} className={cn("mr-[0.24em] inline-block", w.tone)}>{w.word}</span>
              ) : (
                <LitWord key={i} {...w} progress={p} at={0.55 + (i / WORDS.length) * 0.32} />
              ),
            )}
          </p>
        </motion.div>
      </div>
    </section>
  );
}
