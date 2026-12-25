"use client";
import * as React from "react";
import { motion } from "motion/react";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { useUIStore, type Flight } from "@/store/useUIStore";

/**
 * Curved Paths (05): renders glowing badges that fly along a quadratic Bézier
 * arc from where they were launched into the My Pass navbar badge.
 */
export function FlightLayer() {
  const flights = useUIStore((s) => s.flights);
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[90]">
      {flights.map((f) => (
        <FlyingBadge key={f.id} flight={f} />
      ))}
    </div>
  );
}

function target() {
  const candidates = ["mypass-badge", "mypass-badge-mobile"].map((id) => document.getElementById(id));
  const el = candidates.find((c) => c && c.getBoundingClientRect().width > 0);
  if (!el) return { x: window.innerWidth - 40, y: 32 };
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

function FlyingBadge({ flight }: { flight: Flight }) {
  const land = useUIStore((s) => s.landFlight);
  const reduce = useReducedMotion();
  const [path] = React.useState(() => {
    const p0 = flight.from;
    const p2 = target();
    // Control point: above the midpoint, pulled up for a pleasing arc.
    const p1 = { x: (p0.x + p2.x) / 2 - 60, y: Math.min(p0.y, p2.y) - 160 };
    const N = 28;
    const xs: number[] = [];
    const ys: number[] = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const u = 1 - t;
      xs.push(u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x);
      ys.push(u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y);
    }
    return { xs, ys };
  });

  React.useEffect(() => {
    if (reduce) land(flight.id);
  }, [reduce, land, flight.id]);
  if (reduce) return null;

  const color = flight.tone === "amber" ? "#D97706" : "#0284C7";
  return (
    <motion.div
      className="absolute left-0 top-0 -ml-3 -mt-3 size-6 rounded-full"
      style={{ background: `radial-gradient(circle, #fff 0 22%, ${color} 46%, transparent 72%)`, boxShadow: `0 0 18px 6px ${color}55` }}
      initial={{ x: path.xs[0], y: path.ys[0], scale: 0.6, opacity: 0 }}
      animate={{ x: path.xs, y: path.ys, scale: [0.6, 1.25, 1, 0.5], opacity: [0, 1, 1, 0.9] }}
      transition={{ duration: 0.85, ease: [0.45, 0, 0.2, 1] }}
      onAnimationComplete={() => land(flight.id)}
    />
  );
}
