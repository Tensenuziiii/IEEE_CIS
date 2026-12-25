"use client";
import * as React from "react";
import { motion } from "motion/react";
import { CalendarDays, MapPin } from "lucide-react";
import { LogoMark } from "@/components/layout/Logo";
import { Foil, Guilloche, Tilt } from "@/components/motion/Tilt";
import { settleContainer, settleItem } from "@/lib/motion";
import { cn } from "@/lib/utils";

/**
 * The foil event pass: artwork on top, a stub with the QR code below. It leans
 * towards the pointer and rocks on its own, so the foil keeps catching the light.
 * Its text lands with Delayed Settle (11).
 */
export function PassCard({ art, tag, title, when, where, seed, qr, name, detail, code, blank = false, className }: {
  art: React.ReactNode;
  tag?: string;
  title: string;
  when: string;
  where: string;
  seed: number;
  qr: React.ReactNode;
  name: string;
  detail: string;
  code: string;
  /** Nobody's pass yet: details are greyed out. */
  blank?: boolean;
  className?: string;
}) {
  const soft = blank ? "text-ink-muted" : "text-ink";
  return (
    <Tilt idle max={8} className={cn("mx-auto w-full max-w-[25rem] [--cut:11.25rem] sm:[--cut:12rem]", className)}>
      <div aria-hidden className="absolute inset-x-[5%] -bottom-7 h-16 bg-[radial-gradient(closest-side,rgb(0_58_99/0.42),transparent)]" />
      <motion.div variants={settleContainer(0.05, 0.2)} initial="hidden" animate="show" className="stub-below relative overflow-hidden rounded-[2rem] bg-white">
        {/* Printed first: artwork, stub, foil. Words and code go on top, so they stay sharp. */}
        <div className="absolute inset-x-0 top-0 h-52 sm:h-60">
          {art}
          <div className="absolute inset-x-0 -bottom-px h-28 bg-gradient-to-t from-white to-white/0" />
        </div>
        <div className="absolute inset-x-0 bottom-0 h-[var(--cut)] bg-gradient-to-br from-cobalt-50 via-white to-amber-50">
          <span aria-hidden className="absolute inset-x-6 top-0 border-t-2 border-dashed border-cobalt/25" />
          <Guilloche seed={seed} className="text-cobalt/15" />
        </div>
        <Foil className="mix-blend-normal" strength={0.62} />

        <div className="relative px-6 pb-6 pt-44 sm:px-7 sm:pt-52">
          <motion.p variants={settleItem} className={cn("font-display text-[2rem] font-bold leading-[0.95] tracking-[-0.045em] sm:text-[2.35rem]", soft)}>{title}</motion.p>
          <motion.div variants={settleItem} className="mt-3 space-y-1 text-[15px] text-ink-soft">
            <p className="flex items-center gap-2"><CalendarDays className="size-4 shrink-0 text-azure" /> {when}</p>
            <p className="flex items-center gap-2"><MapPin className="size-4 shrink-0 text-azure" /> {where}</p>
          </motion.div>
        </div>
        <div className="relative flex h-[var(--cut)] items-center gap-4 px-6 sm:gap-5 sm:px-7">
          <motion.div variants={settleItem} className="shrink-0">{qr}</motion.div>
          <div className="min-w-0 flex-1">
            <motion.p variants={settleItem} className={cn("line-clamp-2 font-display text-xl font-bold leading-[1.05] tracking-tight [overflow-wrap:anywhere]", soft)}>{name}</motion.p>
            <motion.p variants={settleItem} className="mt-1 text-sm leading-snug text-ink-soft [overflow-wrap:anywhere]">{detail}</motion.p>
            <motion.p variants={settleItem} className={cn("mt-2.5 whitespace-nowrap font-display text-lg font-bold tabular-nums", blank ? "text-ink-muted" : "text-cobalt")}>{code}</motion.p>
          </div>
        </div>
        <div className="absolute inset-x-5 top-5 flex items-center justify-between">
          <span className="glass-strong flex items-center gap-2 rounded-full py-1.5 pl-1.5 pr-3.5 font-display text-sm font-bold text-ink"><LogoMark className="size-7" /> IEEE CIS</span>
          {tag && <span className="glass-strong rounded-full px-3.5 py-2 text-sm font-semibold text-ink">{tag}</span>}
        </div>
      </motion.div>
    </Tilt>
  );
}
