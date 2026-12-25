"use client";
import * as React from "react";
import { MoreHorizontal, X } from "lucide-react";
import { animate, motion, useMotionValue, useTransform, type PanInfo } from "motion/react";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { DRAG_ELASTIC, springs } from "@/lib/motion";
import { cn } from "@/lib/utils";

export interface SwipeAction {
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
  tone?: "cobalt" | "azure" | "danger";
  /** Asked before the action runs: the first tap shows this, the second one does it. */
  confirm?: string;
}

const toneClass = { cobalt: "bg-cobalt text-white", azure: "bg-[#0371ab] text-white", danger: "bg-danger text-white" };
const ACTION_W = 84;

/**
 * Swipe Reveal (13): swipe left to uncover quick actions; the row snaps open or
 * closed depending on distance and speed. The dots button does the same for
 * mouse and keyboard.
 */
export function SwipeableTicketRow({ actions, children, className, name }: { actions: SwipeAction[]; children: React.ReactNode; className?: string; name: string }) {
  const reduce = useReducedMotion();
  const width = actions.length * ACTION_W;
  const x = useMotionValue(0);
  const [open, setOpen] = React.useState(false);
  const [asking, setAsking] = React.useState<string | null>(null);
  const opacity = useTransform(x, [-width, -24, 0], [1, 0.4, 0]);

  const snap = (to: boolean) => {
    setOpen(to);
    if (!to) setAsking(null);
    animate(x, to ? -width : 0, reduce ? { duration: 0 } : springs.rubberBand);
  };

  const onDragEnd = (_: unknown, info: PanInfo) => {
    const wantsOpen = info.offset.x < -width / 2 || info.velocity.x < -400;
    const wantsClosed = info.offset.x > width / 3 || info.velocity.x > 400;
    snap(open ? !wantsClosed : wantsOpen);
  };

  return (
    <div className={cn("relative overflow-hidden rounded-3xl", className)}>
      <motion.div style={{ opacity }} className="absolute inset-y-px right-px flex overflow-hidden rounded-r-[1.4rem]" aria-hidden={!open}>
        {actions.map((a) => (
          <button
            key={a.label}
            type="button"
            tabIndex={open ? 0 : -1}
            onClick={() => {
              if (a.confirm && asking !== a.label) return setAsking(a.label);
              a.onClick();
              snap(false);
            }}
            style={{ width: ACTION_W }}
            className={cn("flex h-full flex-col items-center justify-center gap-1.5 px-1 text-center text-[13px] font-semibold leading-tight", toneClass[a.tone ?? "cobalt"])}
          >
            {asking !== a.label && a.icon}
            {asking === a.label ? a.confirm : a.label}
          </button>
        ))}
      </motion.div>
      <motion.div
        drag="x"
        dragDirectionLock
        dragConstraints={{ left: -width, right: 0 }}
        dragElastic={DRAG_ELASTIC}
        dragMomentum={false}
        onDragEnd={onDragEnd}
        style={{ x, touchAction: "pan-y" }}
        className="relative z-10 flex cursor-grab items-center rounded-3xl bg-white pr-2 shadow-[0_14px_34px_-24px_rgb(4_40_70/0.6)] ring-1 ring-inset ring-ink/[0.07] active:cursor-grabbing sm:pr-3"
      >
        <div className="min-w-0 flex-1">{children}</div>
        <button
          type="button"
          aria-expanded={open}
          aria-label={open ? "Hide actions" : `More for ${name}`}
          onPointerDownCapture={(e) => e.stopPropagation()}
          onClick={() => snap(!open)}
          className="grid size-11 shrink-0 place-items-center rounded-full text-ink-soft transition-colors hover:bg-cobalt-50 hover:text-cobalt"
        >
          {open ? <X className="size-5" /> : <MoreHorizontal className="size-5" />}
        </button>
      </motion.div>
    </div>
  );
}
