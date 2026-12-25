"use client";
import * as React from "react";
import { motion } from "motion/react";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { springs } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { toast, useSavedStore, useUIStore } from "@/store/useUIStore";

/**
 * Bookmark Fold (03) + Curved Path emitter (05).
 * A hinged ribbon: the tail folds down from behind the top band around a crease
 * (rotateX, perspective 600, origin top). Saving launches a glowing badge along
 * a Bézier arc into the My Pass nav badge. Saved IDs persist to localStorage.
 */
export function BookmarkRibbon({ eventId, title, className }: { eventId: string; title: string; className?: string }) {
  const reduce = useReducedMotion();
  const saved = useSavedStore((s) => s.saved.includes(eventId));
  const toggle = useSavedStore((s) => s.toggle);
  const launchFlight = useUIStore((s) => s.launchFlight);
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);
  const isSaved = mounted && saved;

  return (
    <button
      type="button"
      aria-pressed={isSaved}
      aria-label={isSaved ? `Remove ${title} from saved events` : `Save ${title}`}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        const nowSaved = toggle(eventId);
        if (nowSaved) {
          const r = e.currentTarget.getBoundingClientRect();
          launchFlight({ x: r.left + r.width / 2, y: r.top + r.height / 2 }, "amber");
          toast.success("Event saved", `${title} is bookmarked on this device.`);
        } else {
          toast.info("Removed from saved", title);
        }
      }}
      className={cn("group absolute right-4 top-0 z-20 h-14 w-9 outline-none", className)}
      style={{ perspective: 600 }}
    >
      {/* Top band (always visible, the hinge) */}
      <span
        className={cn(
          "absolute inset-x-0 top-0 h-5 rounded-b-[3px] shadow-sm transition-colors duration-300",
          isSaved ? "bg-amber" : "bg-white/85 ring-1 ring-ink/10 group-hover:bg-white",
        )}
      />
      {/* Folding tail with V-notch */}
      <motion.span
        aria-hidden
        className="absolute inset-x-0 top-5 h-8 origin-top"
        style={{ transformPerspective: 600, transformOrigin: "top" }}
        initial={false}
        animate={{ rotateX: isSaved ? 0 : reduce ? 0 : -172, opacity: isSaved ? 1 : 0 }}
        transition={{ ...springs.rubberBand, opacity: { duration: 0.12, delay: isSaved ? 0 : 0.22 } }}
      >
        <span
          className="absolute inset-0 bg-gradient-to-b from-[#c26a05] to-amber"
          style={{ clipPath: "polygon(0 0, 100% 0, 100% 100%, 50% 72%, 0 100%)" }}
        />
        {/* crease shading */}
        <span className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-b from-black/25 to-transparent" />
      </motion.span>
      <svg viewBox="0 0 24 24" aria-hidden className={cn("absolute left-1/2 top-[3px] size-3.5 -translate-x-1/2 transition-colors", isSaved ? "fill-white stroke-white" : "fill-none stroke-cobalt")} strokeWidth="2.4">
        <path d="M6 3h12v18l-6-4-6 4z" strokeLinejoin="round" />
      </svg>
    </button>
  );
}
