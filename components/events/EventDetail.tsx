"use client";
import * as React from "react";
import { motion } from "motion/react";
import { ArrowLeft, CalendarDays, CalendarPlus, Clock, MapPin, Mic2, Users } from "lucide-react";
import type { CisEvent } from "@/types";
import { EventCover } from "@/components/CoverArt";
import { AppLink } from "@/components/layout/PageTransition";
import { BookmarkRibbon } from "@/components/motion/BookmarkRibbon";
import { ResourceFolder } from "@/components/motion/ResourceFolder";
import { RollingNumber } from "@/components/motion/RollingNumber";
import { TactileButton } from "@/components/motion/TactileButton";
import { Gallery } from "./GalleryLightbox";
import { SeatMeter } from "./EventCard";
import { useCountdown } from "@/hooks/useCountdown";
import { useEvents, seatsLeft } from "@/hooks/useEvents";
import { settleContainer, settleItem } from "@/lib/motion";
import { buildIcs, cn, downloadBlob, formatDate, formatTime } from "@/lib/utils";
import { useUIStore } from "@/store/useUIStore";

const heading = "text-[clamp(2rem,4vw,3.4rem)] font-bold leading-none tracking-[-0.045em] text-ink";

/** Curved corner that lets the title tab melt into the page. */
const Fillet = ({ className }: { className: string }) => (
  <span aria-hidden className={`pointer-events-none absolute size-9 bg-[radial-gradient(circle_at_100%_0,transparent_2.2rem,var(--color-canvas)_2.25rem)] ${className}`} />
);

function Starts({ event }: { event: CisEvent }) {
  const left = useCountdown(event.startsAt);
  return (
    <p role="timer" aria-label="Time until it starts" className="flex items-baseline gap-3 font-display font-bold text-ink">
      {(["days", "hours", "minutes"] as const).map((unit) => (
        <span key={unit} className="flex items-baseline gap-1">
          <RollingNumber value={left?.[unit] ?? 0} pad={2} className="text-4xl leading-none" />
          <span className="relative bottom-1 font-sans text-sm font-medium text-ink-muted">{{ days: "days", hours: "hrs", minutes: "min" }[unit]}</span>
        </span>
      ))}
    </p>
  );
}

export function EventDetail({ slug, initial }: { slug: string; initial?: CisEvent }) {
  const { events, loading } = useEvents();
  const event = loading ? (events.find((e) => e.slug === slug) ?? initial) : events.find((e) => e.slug === slug);
  const openRegistration = useUIStore((s) => s.openRegistration);

  if (!event) {
    return (
      <section data-cue="lost" className="grid min-h-[90svh] place-items-end justify-center px-5 pb-[16svh] text-center">
        <div className="halo">
          <h1 className={heading}>{loading ? "Looking for that event" : "That event isn't here"}</h1>
          {!loading && <TactileButton className="mt-6" size="lg" href="/events">See every event</TactileButton>}
        </div>
      </section>
    );
  }
  const upcoming = event.status === "upcoming";
  const full = seatsLeft(event) === 0;

  return (
    <article data-cue="event-page" className="relative">
      <header data-fade className="relative z-10 px-3 pt-3 sm:px-4 sm:pt-4">
        <div className="relative h-[72svh] min-h-[29rem] rounded-[2rem] sm:rounded-[2.8rem]">
          <div className="absolute inset-0 overflow-hidden rounded-[inherit]"><EventCover event={event} play alt="" /></div>
          <motion.div variants={settleContainer(0.07, 0.15)} initial="hidden" animate="show" className="absolute bottom-0 left-0 max-w-[82%] rounded-tr-[2.2rem] bg-canvas pr-4 pt-4 sm:max-w-[min(94%,58rem)] sm:pr-12 sm:pt-7">
            <Fillet className="-top-9 left-0 rotate-0" />
            <Fillet className="-right-9 bottom-0" />
            <div className="px-2 sm:px-5 lg:pl-[max(1.25rem,calc((100vw-84rem)/2+1rem))]">
              <motion.div variants={settleItem}>
                <AppLink href="/events" className="inline-flex items-center gap-1.5 py-1 text-sm font-medium text-ink-soft hover:text-cobalt"><ArrowLeft className="size-4" /> All events</AppLink>
              </motion.div>
              <motion.h1 variants={settleItem} className="mt-1 text-[clamp(2.6rem,7.4vw,6.8rem)] font-bold leading-[0.88] tracking-[-0.06em] text-ink">{event.title}</motion.h1>
            </div>
          </motion.div>
        </div>
      </header>

      <div data-fade className="mx-auto grid max-w-[84rem] gap-12 px-5 pb-16 pt-6 sm:px-8 lg:grid-cols-[1fr_23rem] lg:gap-20">
        <div className="min-w-0">
          <div className="halo">
            <p className="max-w-2xl font-display text-2xl font-semibold leading-snug tracking-[-0.02em] text-cobalt sm:text-3xl">{event.tagline}</p>
            <p className="mt-5 max-w-2xl text-lg leading-relaxed text-ink-soft">{upcoming ? event.description : event.recap}</p>
            <ul aria-label="Topics" className="mt-6 flex flex-wrap gap-2">
              {event.tags.map((t) => <li key={t} className="rounded-full bg-white px-3.5 py-1.5 text-sm font-medium text-ink-soft ring-1 ring-ink/10">{t}</li>)}
            </ul>
          </div>

          {(upcoming || !!event.speakers?.length) && (
            <section className="mt-16">
              <h2 className={heading}>Who&apos;s speaking</h2>
              <ul className="mt-6 grid gap-4 sm:grid-cols-2">
                {(event.speakers?.length ? event.speakers : [null]).map((s) => (
                  <li key={s?.name ?? "tba"} className={s ? "glass flex items-center gap-4 rounded-3xl p-5" : "flex items-center gap-4 rounded-3xl border-2 border-dashed border-cobalt/25 bg-white/70 p-5"}>
                    <span className={s ? "grid size-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-cobalt to-azure text-white" : "grid size-14 shrink-0 place-items-center rounded-2xl bg-cobalt-50 text-cobalt"}><Mic2 className="size-6" /></span>
                    <span>
                      <span className="block font-display text-lg font-bold leading-tight text-ink">{s ? s.name : "To be announced"}</span>
                      <span className="mt-0.5 block text-sm text-ink-soft">{s ? `${s.role}, ${s.org}` : "Names go up here once confirmed"}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {!!event.gallery?.length && (
            <section className="mt-16">
              <h2 className={heading}>Photos</h2>
              <p className="mt-3 text-ink-soft">
                {event.gallery.some((p) => !p.src) ? "The real photos are still to come, so these frames hold artwork for now." : "Open one to look closer. Pinch or double-tap to zoom."}
              </p>
              <div className="mt-6"><Gallery photos={event.gallery} event={event} /></div>
            </section>
          )}

          {!!event.resources?.length && (
            <section className="mt-16 max-w-2xl">
              <h2 className={heading}>Slides and files</h2>
              <div className="mt-6"><ResourceFolder resources={event.resources} title="Open the folder" /></div>
            </section>
          )}
        </div>

        {/* On phones the date and the button come before the long text. */}
        <aside className={cn("h-fit lg:sticky lg:top-28", upcoming && "max-lg:order-first")}>
          <div className="glass-strong relative space-y-5 rounded-[2rem] p-6 sm:p-7">
            {upcoming && <BookmarkRibbon eventId={event.id} title={event.title} className="right-7" />}
            {upcoming && <Starts event={event} />}
            <ul className="space-y-3 text-ink">
              <li className="flex items-start gap-3"><CalendarDays className="mt-0.5 size-5 shrink-0 text-azure" /> {formatDate(event.startsAt, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</li>
              <li className="flex items-start gap-3"><Clock className="mt-0.5 size-5 shrink-0 text-azure" /> {formatTime(event.startsAt)} to {formatTime(event.endsAt)}{formatDate(event.startsAt) !== formatDate(event.endsAt) && `, ${formatDate(event.endsAt, { day: "numeric", month: "long" })}`}</li>
              <li className="flex items-start gap-3"><MapPin className="mt-0.5 size-5 shrink-0 text-azure" /> {event.venue}</li>
              <li className="flex items-start gap-3">
                <Users className="mt-0.5 size-5 shrink-0 text-azure" />
                {event.participationType === "team"
                  ? `Team event (${event.teamMinSize ?? 2}–${event.teamMaxSize ?? 4} members)`
                  : "Individual event"}
              </li>
              {!upcoming && !!event.attendance && <li className="flex items-start gap-3"><Users className="mt-0.5 size-5 shrink-0 text-azure" /> {event.attendance} came, out of {event.seatsTaken} who signed up</li>}
            </ul>
            {upcoming ? (
              <>
                <SeatMeter event={event} />
                <div className="space-y-2.5">
                  <TactileButton className="w-full" size="lg" disabled={full} onClick={() => openRegistration(event)}>{full ? "Fully booked" : "Save my seat"}</TactileButton>
                  <TactileButton className="w-full" variant="outline" onClick={() => downloadBlob(buildIcs(event), `${event.slug}.ics`, "text/calendar")}><CalendarPlus /> Add to calendar</TactileButton>
                </div>
              </>
            ) : (
              <TactileButton className="w-full" size="lg" href="/events">See what&apos;s next</TactileButton>
            )}
          </div>
        </aside>
      </div>
    </article>
  );
}
