import type { Transition, Variants } from "motion/react";

/**
 * Centralised motion tokens. Every animated component pulls springs from here
 * so the whole app shares one physical "feel".
 * Only GPU-composited properties (transform, opacity, clip-path, pathLength)
 * are animated anywhere in the app.
 */
export const springs = {
  /** Fast, crisp response for presses, toggles and hovers. */
  snappy: { type: "spring", stiffness: 520, damping: 34, mass: 0.7 },
  /** Bouncy pill / layoutId moves (Elastic Toggle). */
  elastic: { type: "spring", stiffness: 420, damping: 24, mass: 0.8 },
  /** Secondary metadata landing with weight (Delayed Settle). */
  settle: { type: "spring", stiffness: 240, damping: 22 },
  /** Soft over-shoot when something snaps back (edge resistance, swipe snap-back). */
  rubberBand: { type: "spring", stiffness: 300, damping: 18, mass: 0.9 },
  /** Cards that lean towards the pointer. */
  tilt: { type: "spring", stiffness: 170, damping: 20, mass: 0.7 },
  /** Slow lift for cards. */
  lift: { type: "spring", stiffness: 300, damping: 26 },
} satisfies Record<string, Transition>;

export const durations = { fast: 0.18, base: 0.32, slow: 0.6 } as const;

export const ease = {
  out: [0.22, 1, 0.36, 1] as const,
  inOut: [0.65, 0, 0.35, 1] as const,
};

/** Rubber-band elasticity used for every draggable surface (Edge Resistance). */
export const DRAG_ELASTIC = 0.18;

/** Delayed-settle container: children land 0.04s apart with the settle spring. */
export const settleContainer = (delay = 0.04, initialDelay = 0): Variants => ({
  hidden: {},
  show: { transition: { staggerChildren: delay, delayChildren: initialDelay } },
});

export const settleItem: Variants = {
  hidden: { opacity: 0, y: 10, scale: 0.98 },
  show: { opacity: 1, y: 0, scale: 1, transition: springs.settle },
};

/** Menu Reversal: in top→bottom, out bottom→top and faster. */
export const menuList: Variants = {
  closed: { transition: { staggerChildren: 0.03, staggerDirection: -1 } },
  open: { transition: { staggerChildren: 0.045, delayChildren: 0.06, staggerDirection: 1 } },
};

export const menuItem: Variants = {
  closed: { opacity: 0, y: -10, transition: { duration: 0.12, ease: ease.inOut } },
  open: { opacity: 1, y: 0, transition: springs.snappy },
};

/** Card Lift hover target. */
export const cardLift = { y: -6, scale: 1.01 };
