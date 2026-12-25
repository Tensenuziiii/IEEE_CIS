/**
 * Darts that breed their way to a target.
 *
 * Every dart carries a list of steering nudges: its genes. Nobody tells it
 * where the target is. After each launch the darts that got closest are more
 * likely to be parents; children mix two parents' genes and get a few random
 * changes. That is a whole genetic algorithm.
 */
export const POPULATION = 70;
/** One launch lasts LIFE ticks; each gene steers for HOLD of them. */
export const LIFE = 190;
export const HOLD = 5;
const GENES = LIFE / HOLD;

/** The world is WORLD_W × WORLD_H units, y pointing down. */
export const WORLD_W = 160;
export const WORLD_H = 100;
export const START = { x: 9, y: 50 };
export const TARGET_R = 6;
const SPEED = 1.05;

export interface Wall {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface Dart {
  x: number;
  y: number;
  heading: number;
  genes: Float32Array;
  /** Recent positions, newest last, as x, y pairs. */
  trail: number[];
  state: "flying" | "crashed" | "hit";
  best: number; // closest it ever got
  at: number; // tick it hit or crashed on
  /** Carried over unchanged because it was among the best. */
  champion: boolean;
}

export class Evolution {
  target = { x: 143, y: 26 };
  walls: Wall[] = [
    { x: 54, y: 34, w: 7, h: 48 },
    { x: 98, y: 8, w: 7, h: 48 },
  ];
  darts: Dart[] = [];
  tick = 0;
  generation = 1;
  /** Hits per finished generation. */
  history: number[] = [];
  /** The best route so far this scene, as x, y pairs. */
  bestPath: number[] = [];

  constructor(private readonly rand: () => number = Math.random) {
    this.restart();
  }

  restart() {
    this.generation = 1;
    this.history = [];
    this.bestPath = [];
    this.launch(Array.from({ length: POPULATION }, () => ({ genes: new Float32Array(GENES).map(() => this.nudge()), champion: false })));
  }

  private nudge() {
    return (this.rand() + this.rand() + this.rand() - 1.5) * 0.17;
  }

  private launch(brood: { genes: Float32Array; champion: boolean }[]) {
    this.tick = 0;
    this.darts = brood.map(({ genes, champion }) => ({ x: START.x, y: START.y, heading: genes[0] * 4, genes, trail: [START.x, START.y], state: "flying", best: 1e9, at: LIFE, champion }));
  }

  get hits() {
    return this.darts.reduce((n, d) => n + (d.state === "hit" ? 1 : 0), 0);
  }

  private blocked(x: number, y: number) {
    if (x < 0 || y < 0 || x > WORLD_W || y > WORLD_H) return true;
    return this.walls.some((w) => x > w.x - 1 && x < w.x + w.w + 1 && y > w.y - 1 && y < w.y + w.h + 1);
  }

  /** Advance one tick. Returns true when a new generation has just been born. */
  step(trail = 26) {
    const gene = Math.floor(this.tick / HOLD);
    for (const d of this.darts) {
      if (d.state === "flying") {
        d.heading += d.genes[gene];
        d.x += Math.cos(d.heading) * SPEED;
        d.y += Math.sin(d.heading) * SPEED;
        const far = Math.hypot(d.x - this.target.x, d.y - this.target.y);
        d.best = Math.min(d.best, far);
        if (far < TARGET_R) Object.assign(d, { state: "hit", at: this.tick });
        else if (this.blocked(d.x, d.y)) Object.assign(d, { state: "crashed", at: this.tick });
        d.trail.push(d.x, d.y);
      }
      while (d.trail.length > trail * 2 || (d.state !== "flying" && d.trail.length > 2)) d.trail.splice(0, 2);
    }
    this.tick++;
    if (this.tick < LIFE && this.darts.some((d) => d.state === "flying")) return false;
    this.breed();
    return true;
  }

  private score(d: Dart) {
    if (d.state === "hit") return 6 + (0.4 * (LIFE - d.at)) / LIFE;
    const near = 1 / (1 + d.best / 14);
    return near * near * near * (d.state === "crashed" ? 0.55 : 1) * 3;
  }

  private breed() {
    this.history.push(this.hits);
    const ranked = this.darts.map((d) => ({ d, s: this.score(d) })).sort((a, b) => b.s - a.s);
    this.bestPath = this.replay(ranked[0].d.genes);
    const total = ranked.reduce((n, r) => n + r.s, 0);
    const pick = () => {
      let r = this.rand() * total;
      for (const { d, s } of ranked) if ((r -= s) <= 0) return d;
      return ranked[0].d;
    };
    const champions = ranked.slice(0, 3).map(({ d }) => ({ genes: d.genes, champion: true }));
    const children = Array.from({ length: POPULATION - champions.length }, () => {
      const mum = pick().genes, dad = pick().genes;
      const cut = Math.floor(this.rand() * GENES);
      const wild = this.rand() < 0.14; // now and then a very different child
      return {
        champion: false,
        genes: mum.map((g, i) => {
          const from = i < cut ? g : dad[i];
          return this.rand() < (wild ? 0.3 : 0.03) ? from + this.nudge() * (wild ? 0.9 : 0.25) : from;
        }),
      };
    });
    this.generation++;
    this.launch([...children, ...champions]);
  }

  /** The route a set of genes would fly, for drawing the leader's path. */
  private replay(genes: Float32Array) {
    let { x, y } = START, heading = genes[0] * 4;
    const path = [x, y];
    for (let t = 0; t < LIFE; t++) {
      heading += genes[Math.floor(t / HOLD)];
      x += Math.cos(heading) * SPEED;
      y += Math.sin(heading) * SPEED;
      path.push(x, y);
      if (this.blocked(x, y) || Math.hypot(x - this.target.x, y - this.target.y) < TARGET_R) break;
    }
    return path;
  }

  /** Run whole generations without showing them. */
  skip(generations: number) {
    for (let n = 0; n < generations; ) if (this.step(1)) n++;
  }
}
