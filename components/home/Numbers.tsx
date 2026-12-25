"use client";
import { ArrowRight } from "lucide-react";
import { AppLink } from "@/components/layout/PageTransition";
import { BeadChart } from "@/components/motion/BeadChart";
import { MeterFill } from "@/components/motion/MeterFill";
import { RollingNumber } from "@/components/motion/RollingNumber";
import { seatsLeft, useEvents } from "@/hooks/useEvents";
import { turnout } from "@/lib/stats";
import { formatDate } from "@/lib/utils";

/** Turnout so far, and where there is still room. */
export function Numbers() {
  const { events } = useEvents();
  const open = events.filter((e) => e.status === "upcoming").sort((a, b) => +new Date(a.startsAt) - +new Date(b.startsAt));
  const bars = turnout(events);
  if (bars.length === 0 && open.length === 0) return null;

  return (
    <section id="numbers" data-cue="numbers" className="relative py-[12svh]">
      <div data-fade className="mx-auto grid max-w-[84rem] gap-5 px-5 sm:px-8 lg:grid-cols-[1.35fr_1fr]">
        {bars.length > 0 && (
          <div className="glass-strong rounded-[2.2rem] p-6 sm:p-10">
            <h2 className="text-[clamp(1.9rem,3.6vw,3.2rem)] font-bold leading-none text-ink">Who shows up</h2>
            <div className="mt-8"><BeadChart bars={bars} /></div>
          </div>
        )}
        {open.length > 0 && (
          <div className="flex flex-col rounded-[2.2rem] bg-gradient-to-br from-cobalt via-azure to-cobalt p-6 text-white shadow-[0_40px_70px_-40px_rgb(0_58_99/0.9)] sm:p-10">
            <h2 className="text-[clamp(1.9rem,3.6vw,3.2rem)] font-bold leading-none">Room for you</h2>
            <ul className="mt-6 flex flex-1 flex-col justify-around gap-2">
              {open.map((e) => (
                <li key={e.id}>
                  <AppLink href={`/events/${e.slug}`} className="group -mx-3 block rounded-2xl px-3 py-3.5 transition-colors hover:bg-white/10 focus-visible:outline-white">
                    <span className="flex items-end justify-between gap-4">
                      <span className="min-w-0">
                        <span className="block text-sm text-white/85">{formatDate(e.startsAt, { day: "numeric", month: "long" })}</span>
                        <span className="mt-0.5 block font-display text-xl font-bold leading-tight">{e.title}</span>
                      </span>
                      <span className="shrink-0 text-right">
                        <RollingNumber value={seatsLeft(e)} className="font-display text-4xl font-bold leading-none" />
                        <span className="block text-sm text-white/85">seats left</span>
                      </span>
                    </span>
                    <span className="mt-3 flex items-center gap-3">
                      <MeterFill value={e.seatsTaken} max={e.capacity} tone="gold" label={`${e.seatsTaken} of ${e.capacity} seats taken`} className="bg-white/25" />
                      <ArrowRight aria-hidden className="size-4 shrink-0 transition-transform group-hover:translate-x-1" />
                    </span>
                  </AppLink>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
