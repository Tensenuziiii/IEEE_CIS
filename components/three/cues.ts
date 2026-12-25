/**
 * What the bead swarm should be doing, and where, for each part of the site.
 *
 * A section opts in with `data-cue="hero"`. As it crosses the middle of the
 * screen the swarm flows into that cue's shape and pose; between two sections
 * it is a blend of both, so scrolling scrubs the morph.
 *
 * x / y are fractions of the half-screen (0,0 = centre, 1 = edge). `size` is
 * the share of the screen height (or width with fit: "w") the shape fills.
 */
export type ShapeId = "brain" | "network" | "wave" | "helix" | "gyro" | "globe" | "stars" | "words";

export interface Pose {
  x: number;
  y: number;
  size: number;
  fit?: "h" | "w";
  /** Tilt, turn and roll in radians. */
  rx?: number;
  ry?: number;
  rz?: number;
  /** How much of the continuous spin (and scroll spin) this pose takes. */
  spin?: number;
  /** Gentle rocking for shapes that should keep facing the reader. */
  sway?: number;
  /** Bead size multiplier. */
  bead?: number;
  /** 1 = full colour, 0 = invisible against the page. */
  fade?: number;
  /** How strongly far beads melt into the page. */
  fog?: number;
  /** Lifts the shading, for when the camera is inside a shape. */
  lift?: number;
  /** Strength of the travelling signals (brain synapses, globe routes). */
  arcs?: number;
  /** Soft shadow underneath. */
  shadow?: number;
}
export interface Cue extends Pose {
  shape: ShapeId;
  /** Overrides for upright phones and tablets, where shapes sit above the text instead of beside it. */
  tall?: Partial<Pose>;
  /** The section stacks on every screen under 1024px, sideways ones included. */
  stacks?: boolean;
}

const cue = <T extends Record<string, Cue>>(c: T) => c;

export const CUES = cue({
  /* Home, top to bottom */
  hero: { shape: "brain", x: 0.41, y: 0.06, size: 0.8, rx: 0.2, ry: -2.75, spin: 1, fog: 0.35, arcs: 1, shadow: 1, tall: { y: 0.5, x: 0.02, size: 0.8, fit: "w" } },
  dive: { shape: "brain", x: 0, y: -0.15, size: 5.4, rx: 0.35, ry: -2.75, spin: 1, bead: 0.46, fog: 0.9, lift: 0.75, tall: { x: 0, y: 0, size: 5, fit: "w" } },
  statement: { shape: "stars", x: 0, y: 0, size: 1.15, spin: 0, sway: 0.5, fade: 0.5, fog: 0.85 },
  "lab-neural": { shape: "network", stacks: true, x: -0.47, y: 0.02, size: 0.52, rx: 0.12, ry: 0.36, sway: 1, fog: 0.5, tall: { x: 0, y: 0.3, size: 0.64, fit: "w" } },
  "lab-fuzzy": { shape: "wave", stacks: true, x: 0.5, y: -0.04, size: 0.58, rx: 0.52, ry: -0.42, sway: 1, fog: 0.5, tall: { x: 0, y: 0.28, size: 0.66, fit: "w" } },
  "lab-evolve": { shape: "helix", stacks: true, x: -0.48, y: 0.1, size: 0.68, rx: 0.1, rz: 1.02, spin: 2.2, fog: 0.5, tall: { x: 0, y: 0.3, size: 0.66, fit: "w", rz: 1.25 } },
  "lab-name": { shape: "words", x: 0, y: 0.26, size: 0.86, fit: "w", sway: 0.6, fog: 0.2, shadow: 0.8, tall: { y: 0.3, size: 0.98 } },
  next: { shape: "gyro", x: 0, y: 0.02, size: 1.3, rx: 0.42, rz: 0.2, spin: 0.6, fog: 0.75, fade: 0.95, tall: { size: 1.25, fit: "w", y: 0.1 } },
  recaps: { shape: "wave", x: 0, y: -0.62, size: 0.95, fit: "w", rx: 0.34, sway: 0.4, fog: 0.8, fade: 0.8, tall: { size: 1.8, y: -0.5 } },
  numbers: { shape: "stars", x: 0, y: 0, size: 1.2, sway: 0.5, fade: 0.55, fog: 0.8 },
  join: { shape: "globe", x: 0, y: -1.72, size: 1.62, rx: 0.5, ry: -1.5, spin: 0.55, arcs: 1, fog: 0.5, tall: { y: -1.02, size: 1.7, fit: "w" } },

  /* Other pages */
  events: { shape: "gyro", x: 0.62, y: 0.3, size: 0.86, rx: 0.5, rz: -0.24, spin: 0.8, fog: 0.6, tall: { x: 0.4, y: 0.7, size: 0.8, fit: "w" } },
  "event-page": { shape: "gyro", x: 0.78, y: 0.55, size: 1.05, rx: 0.9, rz: 0.3, spin: 0.6, fog: 0.75, fade: 0.85, tall: { x: 0.6, y: 0.7, size: 0.9, fit: "w", fade: 0.25 } },
  team: { shape: "globe", x: 0.58, y: 0.2, size: 0.92, rx: 0.34, spin: 0.8, arcs: 1, fog: 0.45, tall: { x: 0.62, y: 0.8, size: 0.8, fit: "w" } },
  calm: { shape: "stars", x: 0, y: 0, size: 1.15, sway: 0.4, fade: 0.38, fog: 0.8 },
  lost: { shape: "words", x: 0, y: 0.2, size: 0.7, fit: "w", sway: 0.8, fog: 0.2, tall: { size: 0.94 } },
});

export type CueId = keyof typeof CUES;
export const isCue = (id: string | undefined): id is CueId => !!id && id in CUES;

/** Where the swarm heads the moment a link is pressed, before the next page has rendered. */
export function routeCue(route: string): CueId {
  if (route.startsWith("/events/")) return "event-page";
  if (route.startsWith("/events") || route.startsWith("/gallery")) return "events";
  if (route.startsWith("/team")) return "team";
  if (route.startsWith("/my-pass")) return "calm";
  return "hero";
}

/** The pose for a screen of this size, in CSS pixels. Mirrors the `lg` and `wide` layouts in the stylesheet. */
export function poseFor(id: CueId, width: number, height: number): Cue {
  const c: Cue = CUES[id];
  return c.tall && width < 1024 && (c.stacks || height > width) ? { ...c, ...c.tall } : c;
}
