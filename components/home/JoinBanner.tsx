"use client";
import * as React from "react";
import { usePathname } from "next/navigation";
import { motion, useScroll, useTransform } from "motion/react";
import { TactileButton } from "@/components/motion/TactileButton";
import { nextUp, useEvents } from "@/hooks/useEvents";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { formatDate } from "@/lib/utils";
import { useUIStore } from "@/store/useUIStore";

/** The last scene: one huge invitation with the bead globe rising underneath it. */
export function JoinBanner() {
  const pathname = usePathname();
  const { events } = useEvents();
  const openRegistration = useUIStore((s) => s.openRegistration);
  const reduce = useReducedMotion();
  const ref = React.useRef<HTMLElement>(null);
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ["start end", "center center"] });
  const scale = useTransform(p, [0, 1], [0.72, 1]);
  const y = useTransform(p, [0, 1], [120, 0]);
  const next = nextUp(events);

  return (
    <section ref={ref} data-cue="join" aria-labelledby="join-title" className="relative">
      <div data-fade className="mx-auto flex min-h-[135svh] max-w-[84rem] flex-col items-center px-5 pt-[20svh] text-center sm:px-8">
        <motion.div key={String(reduce)} style={reduce ? undefined : { scale, y }} className="halo">
          <h2 id="join-title" className="text-[clamp(3.6rem,12.5vw,12rem)] font-bold leading-[0.84] tracking-[-0.065em] text-ink">
            See you {next ? <>on<br /><span className="text-gradient pr-[0.06em]">{formatDate(next.startsAt, { day: "numeric", month: "long" })}</span></> : <><br /><span className="text-gradient pr-[0.06em]">soon</span></>}
          </h2>
          <p className="mx-auto mt-7 max-w-lg text-base leading-relaxed text-ink-soft sm:text-xl">
            Fill in one short form and your ticket is waiting in My Pass, ready to scan at the door.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <TactileButton magnetic size="lg" onClick={() => openRegistration(next ?? null)}>{next ? "Save my seat" : "Save my profile"}</TactileButton>
            {pathname === "/team" ? (
              <TactileButton magnetic size="lg" variant="secondary" href="/events">See the events</TactileButton>
            ) : (
              <TactileButton magnetic size="lg" variant="secondary" href="/team">Meet the team</TactileButton>
            )}
          </div>
        </motion.div>
      </div>
    </section>
  );
}
