"use client";
import * as React from "react";
import { motion, useInView, useScroll, useTransform } from "motion/react";
import { ArrowRight, Clock, MapPin } from "lucide-react";
import { EventCover } from "@/components/CoverArt";
import { BookmarkRibbon } from "@/components/motion/BookmarkRibbon";
import { RollingNumber } from "@/components/motion/RollingNumber";
import { TactileButton } from "@/components/motion/TactileButton";
import { Foil, Guilloche, Tilt } from "@/components/motion/Tilt";
import { SeatMeter } from "@/components/events/EventCard";
import { useCountdown } from "@/hooks/useCountdown";
import { nextUp, seatsLeft, useEvents } from "@/hooks/useEvents";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { formatDate, formatTime } from "@/lib/utils";
import { useUIStore } from "@/store/useUIStore";
import type { CisEvent } from "@/types";

/** Decorative bars: the same event always prints the same code. */
export function Barcode({ text, className }: { text: string; className?: string }) {
  const bars = React.useMemo(() => {
    let h = 7;
    return Array.from({ length: 46 }, (_, i) => {
      h = (h * 31 + text.charCodeAt(i % text.length) + i) >>> 0;
      return { wide: 1 + ((h >>> 3) % 3), gap: 1 + ((h >>> 6) % 2) };
    });
  }, [text]);
  let x = 0;
  const rects = bars.map((b) => {
    const at = x;
    x += b.wide + b.gap;
    return { at, wide: b.wide };
  });
  return (
    <svg aria-hidden viewBox={`0 0 ${x} 20`} preserveAspectRatio="none" className={className} fill="currentColor">
      {rects.map((r) => <rect key={r.at} x={r.at} width={r.wide} height="20" />)}
    </svg>
  );
}

function Countdown({ event }: { event: CisEvent }) {
  const left = useCountdown(event.startsAt);
  return (
    <div role="timer" aria-label="Time until it starts" className="grid grid-cols-4 gap-2 text-center">
      {(["days", "hours", "minutes", "seconds"] as const).map((unit) => (
        <div key={unit} className="rounded-xl bg-white/80 pb-1.5 pt-2 shadow-[inset_0_0_0_1px_rgb(0_98_155/0.12)]">
          <RollingNumber value={left?.[unit] ?? 0} pad={2} className="justify-center font-display text-2xl font-bold leading-none text-cobalt" />
          <span className="mt-1 block text-[11px] leading-none text-ink-muted">{{ days: "days", hours: "hours", minutes: "min", seconds: "sec" }[unit]}</span>
        </div>
      ))}
    </div>
  );
}

/** The next event as one enormous foil ticket that swings up into view and leans with the pointer. */
export function NextTicket() {
  const { events } = useEvents();
  const event = nextUp(events);
  if (!event) return null;
  return <NextTicketView event={event} />;
}

function NextTicketView({ event }: { event: CisEvent }) {
  const openRegistration = useUIStore((s) => s.openRegistration);
  const reduce = useReducedMotion();
  const ref = React.useRef<HTMLElement>(null);
  const seen = useInView(ref, { amount: 0.25 });
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ["start end", "center center"] });
  const rotateX = useTransform(p, [0.1, 1], [58, 0]);
  const y = useTransform(p, [0.1, 1], [220, 0]);
  const scale = useTransform(p, [0.1, 1], [0.78, 1]);
  const full = seatsLeft(event) === 0;

  return (
    <section ref={ref} data-cue="next" aria-labelledby="next-title" className="relative">
      <div data-fade className="mx-auto grid min-h-[125svh] max-w-[78rem] place-items-center px-5 py-28 sm:px-8">
        <motion.div key={String(reduce)} style={reduce ? undefined : { rotateX, y, scale, transformPerspective: 1500 }} className="w-full">
          <Tilt idle max={7} className="[--cut:20.5rem] lg:[--cut:19rem]">
            {/* Shadow, then the printed body, then everything that floats just above it */}
            <div aria-hidden className="absolute inset-x-[6%] -bottom-10 h-24 bg-[radial-gradient(closest-side,rgb(0_58_99/0.4),transparent)]" />
            <div className="stub-below lg:stub-right absolute inset-0 overflow-hidden rounded-[2.2rem] bg-white">
              <div className="absolute inset-x-0 top-0 h-[17rem] lg:inset-y-0 lg:left-[30%] lg:right-[var(--cut)] lg:h-auto">
                <EventCover event={event} play={seen} />
                <div className="absolute inset-0 bg-gradient-to-t from-white via-white/0 to-white/0 lg:bg-gradient-to-r lg:from-white lg:via-white/45 lg:via-30%" />
              </div>
              <div className="absolute inset-x-0 bottom-0 h-[var(--cut)] bg-gradient-to-br from-cobalt-50 via-white to-amber-50 text-cobalt/20 lg:inset-y-0 lg:left-auto lg:h-auto lg:w-[var(--cut)]">
                <Guilloche seed={event.coverSeed} />
              </div>
              <div className="absolute inset-x-6 bottom-[var(--cut)] border-t-2 border-dashed border-cobalt/25 lg:inset-x-auto lg:inset-y-6 lg:bottom-6 lg:right-[var(--cut)] lg:border-l-2 lg:border-t-0" />
              <Foil className="mix-blend-normal" strength={0.62} />
            </div>

            <BookmarkRibbon eventId={event.id} title={event.title} className="right-7 lg:right-[calc(var(--cut)+1.6rem)]" />
            <div className="relative grid transform-3d lg:grid-cols-[1fr_var(--cut)]">
              <div className="flex min-h-[27rem] flex-col items-start p-6 pt-[14.5rem] [transform:translateZ(44px)] sm:p-10 sm:pt-[14.5rem] lg:min-h-[31rem] lg:p-12 lg:pr-0">
                <p className="rounded-full bg-ink px-3.5 py-1.5 text-sm font-semibold text-white">Next up: {event.category.toLowerCase()}</p>
                <h2 id="next-title" className="mt-4 max-w-[11ch] text-[clamp(2.5rem,5.6vw,5rem)] font-bold leading-[0.92] tracking-[-0.05em] text-ink">{event.title}</h2>
                <p className="mt-4 max-w-sm text-base leading-relaxed text-ink-soft sm:text-lg">{event.tagline}</p>
                <div className="mt-auto flex gap-2.5 pt-7 sm:gap-3">
                  <TactileButton magnetic size="lg" className="max-sm:px-5" disabled={full} onClick={() => openRegistration(event)}>{full ? "Fully booked" : "Save my seat"}</TactileButton>
                  <TactileButton magnetic size="lg" variant="secondary" className="max-sm:px-5" href={`/events/${event.slug}`}>Details <ArrowRight /></TactileButton>
                </div>
              </div>
              <div className="flex h-[var(--cut)] flex-col justify-between p-6 [transform:translateZ(26px)] sm:px-10 lg:h-auto lg:p-8">
                <div className="flex items-end justify-between gap-4 lg:block">
                  <p className="font-display font-bold leading-none text-ink">
                    <span className="block text-7xl tracking-[-0.06em] lg:text-[7.5rem] lg:leading-[0.85]">{formatDate(event.startsAt, { day: "numeric" })}</span>
                    <span className="mt-1 block text-2xl text-cobalt lg:mt-3 lg:text-3xl">{formatDate(event.startsAt, { month: "long" })}</span>
                  </p>
                  <div className="space-y-1.5 text-sm font-medium text-ink-soft lg:mt-4">
                    <p className="flex items-center gap-2"><Clock className="size-4 text-azure" /> {formatTime(event.startsAt)}</p>
                    <p className="flex items-center gap-2"><MapPin className="size-4 shrink-0 text-azure" /> {event.venue}</p>
                  </div>
                </div>
                <Countdown event={event} />
                <SeatMeter event={event} />
                <Barcode text={event.slug} className="h-9 w-full text-ink lg:h-11" />
              </div>
            </div>
          </Tilt>
        </motion.div>
      </div>
    </section>
  );
}
