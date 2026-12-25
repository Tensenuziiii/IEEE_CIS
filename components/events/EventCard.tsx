"use client";
import * as React from "react";
import { motion, useMotionValue, useSpring } from "motion/react";
import { ArrowRight, MapPin } from "lucide-react";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import type { CisEvent } from "@/types";
import { EventCover } from "@/components/CoverArt";
import { AppLink } from "@/components/layout/PageTransition";
import { BookmarkRibbon } from "@/components/motion/BookmarkRibbon";
import { MeterFill } from "@/components/motion/MeterFill";
import { ResourceFolder } from "@/components/motion/ResourceFolder";
import { TactileButton } from "@/components/motion/TactileButton";
import { cardLift, springs } from "@/lib/motion";
import { cn, formatDate, formatTime } from "@/lib/utils";
import { seatsLeft } from "@/hooks/useEvents";
import { useUIStore } from "@/store/useUIStore";

/** Shared hover shell: Card Lift (01), 6px up and 1% larger with a cobalt shadow. */
export function LiftCard({ children, className, as = "article" }: { children: React.ReactNode; className?: string; as?: "article" | "div" }) {
  const reduce = useReducedMotion();
  const Comp = as === "article" ? motion.article : motion.div;
  return (
    <Comp
      whileHover={reduce ? undefined : cardLift}
      transition={springs.lift}
      className={cn(
        "group/card glass relative rounded-3xl transition-[box-shadow,border-color] duration-300 hover:border-azure/40 hover:shadow-[var(--shadow-lift)]",
        className,
      )}
    >
      {children}
    </Comp>
  );
}

/** Thumbnail Zoom (08): inner zoom to 1.08 with a damped cursor-tracked parallax pan. */
export function ZoomThumb({ children, className }: { children: React.ReactNode; className?: string }) {
  const reduce = useReducedMotion();
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const x = useSpring(px, { stiffness: 120, damping: 20 });
  const y = useSpring(py, { stiffness: 120, damping: 20 });
  const [hover, setHover] = React.useState(false);
  return (
    <div
      className={cn("relative overflow-hidden", className)}
      onPointerMove={(e) => {
        if (reduce) return;
        const r = e.currentTarget.getBoundingClientRect();
        px.set(((e.clientX - r.left) / r.width - 0.5) * -14);
        py.set(((e.clientY - r.top) / r.height - 0.5) * -10);
      }}
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => {
        setHover(false);
        px.set(0);
        py.set(0);
      }}
    >
      <motion.div className="h-full w-full" style={{ x, y }} animate={{ scale: hover && !reduce ? 1.08 : 1 }} transition={{ type: "spring", stiffness: 140, damping: 22 }}>
        {children}
      </motion.div>
    </div>
  );
}

export function SeatMeter({ event, className }: { event: CisEvent; className?: string }) {
  const left = seatsLeft(event);
  const low = left / event.capacity < 0.2;
  return (
    <div className={className}>
      <p className="mb-2 flex items-baseline justify-between gap-3 text-sm text-ink-soft">
        <span><strong className={cn("font-display text-lg font-bold tabular-nums", low ? "text-[#9a4f00]" : "text-ink")}>{left}</strong> {left === 1 ? "seat" : "seats"} left</span>
        <span className="tabular-nums">of {event.capacity}</span>
      </p>
      <MeterFill value={event.seatsTaken} max={event.capacity} tone={low ? "amber" : "cobalt"} label={`${event.seatsTaken} of ${event.capacity} seats taken`} />
    </div>
  );
}

/** Day and month on a frosted square, like a page torn off a calendar. */
export function DateTile({ iso, className }: { iso: string; className?: string }) {
  return (
    <p className={cn("glass-strong grid size-20 place-content-center rounded-3xl text-center", className)}>
      <span className="font-display text-4xl font-bold leading-none tracking-[-0.05em] text-ink">{formatDate(iso, { day: "numeric" })}</span>
      <span className="mt-0.5 text-sm font-semibold leading-none text-cobalt">{formatDate(iso, { month: "short" })}</span>
    </p>
  );
}

/** An upcoming event as a poster: the artwork fills the card and wakes up when you point at it. */
export function UpcomingEventCard({ event }: { event: CisEvent }) {
  const openRegistration = useUIStore((s) => s.openRegistration);
  const full = seatsLeft(event) === 0;
  return (
    <LiftCard className="flex h-full min-h-[36rem] flex-col justify-end overflow-hidden rounded-[2.2rem] p-3 shadow-[0_34px_60px_-34px_rgb(0_58_99/0.6)] ring-1 ring-white">
      <ZoomThumb className="absolute inset-0"><EventCover event={event} /></ZoomThumb>
      <DateTile iso={event.startsAt} className="pointer-events-none absolute left-4 top-4" />
      <BookmarkRibbon eventId={event.id} title={event.title} className="right-7" />
      <div className="glass-strong pointer-events-none relative rounded-[1.6rem] p-5">
        <p className="text-sm text-ink-soft">
          {event.category}, {formatTime(event.startsAt)}
          {event.participationType === "team" ? ` · Team (${event.teamMinSize ?? 2}–${event.teamMaxSize ?? 4})` : " · Individual"}
        </p>
        <h3 className="mt-1 text-[1.7rem] font-bold leading-[1.02] text-ink">
          {/* The link covers the whole poster; buttons below sit on top of it. */}
          <AppLink href={`/events/${event.slug}`} className="pointer-events-auto after:absolute after:inset-0 after:rounded-[1.6rem] hover:text-cobalt">{event.title}</AppLink>
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">{event.tagline}</p>
        <p className="mt-2 flex items-center gap-1.5 text-sm text-ink-soft"><MapPin className="size-4 shrink-0 text-azure" /> {event.venue}</p>
        <SeatMeter event={event} className="mt-4" />
        <div className="pointer-events-auto relative mt-4 flex gap-2">
          <TactileButton className="flex-1" disabled={full} onClick={() => openRegistration(event)}>{full ? "Fully booked" : "Save my seat"}</TactileButton>
          <TactileButton variant="outline" href={`/events/${event.slug}`} aria-label={`Details of ${event.title}`}>Details</TactileButton>
        </div>
      </div>
    </LiftCard>
  );
}

/** A finished event: poster on top, what happened underneath. */
export function RecapCard({ event, withResources = false }: { event: CisEvent; withResources?: boolean }) {
  return (
    <LiftCard className="flex h-full flex-col overflow-hidden rounded-[2.2rem]">
      <AppLink href={`/events/${event.slug}`} tabIndex={-1} aria-hidden className="block">
        <ZoomThumb className="aspect-[16/11]"><EventCover event={event} /></ZoomThumb>
      </AppLink>
      <DateTile iso={event.startsAt} className="pointer-events-none absolute left-4 top-4" />
      <div className="flex flex-1 flex-col p-6">
        <p className="text-sm text-ink-soft">{event.category}{event.attendance ? `, ${event.attendance} came` : ""}</p>
        <h3 className="mt-1 text-2xl font-bold leading-[1.05] text-ink">
          <AppLink href={`/events/${event.slug}`} className="hover:text-cobalt">{event.title}</AppLink>
        </h3>
        <p className="mt-2.5 line-clamp-3 text-sm leading-relaxed text-ink-soft">{event.recap}</p>
        <AppLink href={`/events/${event.slug}`} aria-label={`See the recap of ${event.title}`} className="group mt-auto inline-flex items-center gap-1.5 self-start pt-5 text-sm font-semibold text-cobalt">
          See the recap <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
        </AppLink>
        {withResources && event.resources && <div className="mt-5"><ResourceFolder resources={event.resources} compact title="Slides and files" /></div>}
      </div>
    </LiftCard>
  );
}
