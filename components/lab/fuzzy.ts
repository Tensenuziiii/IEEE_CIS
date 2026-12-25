/**
 * A cart balancing a pole, steered by fuzzy logic.
 *
 * Instead of an exact formula the controller has soft ideas such as "leaning a
 * little left" and 25 rules of the form IF lean AND swing THEN push. Several
 * rules are usually half-true at once; the push is their weighted average.
 */
export const TERMS = ["far left", "left", "steady", "right", "far right"] as const;
/** Where each idea is most true. Lean in radians, swing in radians per second. */
export const LEAN = [-0.34, -0.13, 0, 0.13, 0.34];
export const SWING = [-1.6, -0.5, 0, 0.5, 1.6];
const PUSH = [-1, -0.45, 0, 0.45, 1];
export const MAX_PUSH = 44;

/** RULES[lean][swing] → which push. Falling right and speeding up means push right, hard. */
export const RULES = TERMS.map((_, i) => TERMS.map((_, j) => Math.min(4, Math.max(0, i + j - 2))));

/** How true each idea is for a measured value: triangles that overlap and always add up to 1. */
export function fuzzify(v: number, centres: readonly number[]) {
  const out = centres.map(() => 0);
  const last = centres.length - 1;
  if (v <= centres[0]) out[0] = 1;
  else if (v >= centres[last]) out[last] = 1;
  else {
    const k = centres.findIndex((c, i) => v >= c && v < centres[i + 1]);
    const t = (v - centres[k]) / (centres[k + 1] - centres[k]);
    out[k] = 1 - t;
    out[k + 1] = t;
  }
  return out;
}

export interface Thought {
  lean: number[];
  swing: number[];
  /** How strongly each of the 25 rules fires. */
  fire: number[][];
  push: number; // −1…1
}

export function think(lean: number, swing: number): Thought {
  const a = fuzzify(lean, LEAN), b = fuzzify(swing, SWING);
  const fire = a.map((p) => b.map((q) => p * q));
  let sum = 0, total = 0;
  fire.forEach((row, i) =>
    row.forEach((f, j) => {
      sum += f * PUSH[RULES[i][j]];
      total += f;
    }),
  );
  return { lean: a, swing: b, fire, push: total ? sum / total : 0 };
}

const G = 9.8, CART = 1, BOB = 0.16;
/** Pole length, in metres. */
export const LENGTH = 1.15;
/** Half the track, in metres. */
export const TRACK = 1.7;

export class CartPole {
  x = 0;
  v = 0;
  /** 0 is straight up, positive leans right. */
  angle = 0.06;
  spin = 0;
  push = 0;
  thought: Thought = think(0, 0);
  rulesOn = true;
  /** Seconds since it fell, or 0 while it is up. */
  fallen = 0;
  upFor = 0;
  /** Where the visitor is pulling the tip, in metres from the middle, or null. */
  pull: number | null = null;

  /** Knock the pole sideways. */
  shove(power: number) {
    this.spin += power;
    this.v -= power * 0.12;
  }
  reset() {
    Object.assign(this, { x: 0, v: 0, angle: 0.05, spin: 0, fallen: 0, upFor: 0, push: 0 });
  }

  step(dt: number) {
    // Lean slightly towards the middle of the track, so the cart wanders home.
    const home = Math.max(-0.15, Math.min(0.15, this.x * 0.1 + this.v * 0.14));
    this.thought = think(this.angle + home, this.spin);
    const up = this.fallen === 0;
    const want = this.rulesOn && up ? this.thought.push * MAX_PUSH : 0;
    this.push += (want - this.push) * Math.min(1, dt * 60);

    const s = Math.sin(this.angle), c = Math.cos(this.angle);
    let force = this.push - this.v * 0.5;
    let twist = 0;
    if (this.pull !== null) twist = Math.max(-16, Math.min(16, (this.pull - (this.x + s * LENGTH)) * 26 - this.spin * 2.2));
    // Standard cart and pendulum equations.
    const mass = CART + BOB;
    const pressed = (force + BOB * LENGTH * this.spin * this.spin * s) / mass;
    const turn = (G * s - c * pressed) / (LENGTH * (4 / 3 - (BOB * c * c) / mass)) + twist;
    const slide = pressed - (BOB * LENGTH * turn * c) / mass;
    this.spin += (turn - this.spin * 0.12) * dt;
    this.v += slide * dt;
    this.angle += this.spin * dt;
    this.x += this.v * dt;
    if (Math.abs(this.x) > TRACK) {
      this.x = Math.sign(this.x) * TRACK;
      this.v *= -0.35; // buffers at both ends
    }

    // Lying on the floor.
    const flat = Math.PI / 2 + 0.12;
    if (Math.abs(this.angle) > flat) {
      this.angle = Math.sign(this.angle) * flat;
      this.spin *= -0.32;
    }
    if (up && Math.abs(this.angle) > 1.15) this.fallen = dt;
    else if (!up) this.fallen += dt;
    if (up) this.upFor += dt;
  }
}
