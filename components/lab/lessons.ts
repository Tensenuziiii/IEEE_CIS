/** What the network can be asked to draw, and the messages it swaps with the page. */
export type Lesson = "CIS" | "Rings" | "Spiral";
export const LESSONS: readonly Lesson[] = ["CIS", "Rings", "Spiral"];

/** The network's answer is sampled on a FIELD × FIELD grid for drawing. */
export const FIELD = 60;
/** …and we peek at PEEKS of its neurons, each on a small PEEK × PEEK grid. */
export const PEEKS = 24;
export const PEEK = 15;
/** Size of the picture used to teach "CIS". */
export const MASK = 96;

export interface Dot {
  x: number; // −1…1, left to right
  y: number; // −1…1, bottom to top
  blue: boolean;
}

export type ToLearner =
  | { type: "lesson"; lesson: Lesson; mask?: Uint8Array }
  | { type: "dots"; dots: Dot[] }
  | { type: "restart" }
  | { type: "run"; on: boolean };

export interface FromLearner {
  field: Uint8Array;
  neurons: Uint8Array;
  round: number;
  /** Share of points it still gets wrong, 0…1. */
  wrong: number;
  size: number;
  done: boolean;
}

/** One random training point for the shapes that are pure maths. Returns the colour (1 = blue). */
export function samplePoint(lesson: "Rings" | "Spiral", rand: () => number, out: Float32Array, at: number) {
  if (lesson === "Rings") {
    const r = Math.sqrt(rand()) * 1.3, a = rand() * Math.PI * 2;
    out[at] = Math.cos(a) * r;
    out[at + 1] = Math.sin(a) * r;
    return Math.floor(r / 0.27) % 2 === 0 ? 1 : 0;
  }
  const x = rand() * 2 - 1, y = rand() * 2 - 1;
  out[at] = x;
  out[at + 1] = y;
  const turn = Math.atan2(y, x) / (Math.PI * 2) - Math.hypot(x, y) * 1.55;
  return turn - Math.floor(turn) < 0.5 ? 1 : 0;
}
