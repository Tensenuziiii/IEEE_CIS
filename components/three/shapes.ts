/**
 * Every form the bead swarm can take. A generator returns, for each bead:
 *   pos  xyz + one shape-specific number (read by the shader's animate())
 *   col  rgb + size (0–255 → 0–SIZE_MAX, in shape units)
 * Bead i is the same bead in every shape. All shapes are roughly unit sized,
 * centred on the origin; the pose (where, how big, which way) lives in cues.ts.
 */
export interface Cloud {
  pos: Float32Array;
  col: Uint8Array;
}

/** Largest bead radius a texel can store, in shape units. */
export const SIZE_MAX = 0.06;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

/* ───────────── palette (sRGB, the site's own tokens) ───────────── */
type RGB = readonly [number, number, number];
const C = {
  abyss: [0, 45, 82],
  deep: [0, 72, 118],
  cobalt: [0, 98, 155],
  azure: [2, 132, 199],
  sky: [56, 178, 240],
  mist: [142, 212, 250],
  pearl: [214, 238, 252],
  amber: [226, 128, 12],
  honey: [251, 178, 48],
} satisfies Record<string, RGB>;

const lerp3 = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const ramp = (stops: RGB[], t: number): RGB => {
  const x = Math.min(0.9999, Math.max(0, t)) * (stops.length - 1);
  const i = Math.floor(x);
  return lerp3(stops[i], stops[i + 1], x - i);
};
const COOL: RGB[] = [C.abyss, C.deep, C.cobalt, C.azure, C.sky, C.mist];

/** Shapes are designed for this many beads; with fewer, each bead grows so surfaces stay closed. */
export const DESIGN_COUNT = 14000;

class Builder {
  readonly pos: Float32Array;
  readonly col: Uint8Array;
  readonly grow: number;
  i = 0;
  constructor(readonly count: number) {
    this.pos = new Float32Array(count * 4);
    this.col = new Uint8Array(count * 4);
    this.grow = Math.sqrt(DESIGN_COUNT / count);
  }
  get full() {
    return this.i >= this.count;
  }
  put(x: number, y: number, z: number, w: number, c: RGB, radius: number, grow = this.grow) {
    if (this.full) return;
    const o = this.i++ * 4;
    this.pos[o] = x;
    this.pos[o + 1] = y;
    this.pos[o + 2] = z;
    this.pos[o + 3] = w;
    this.col[o] = c[0];
    this.col[o + 1] = c[1];
    this.col[o + 2] = c[2];
    this.col[o + 3] = Math.max(1, Math.min(255, Math.round(((radius * grow) / SIZE_MAX) * 255)));
  }
}

const gauss = (r: () => number) => Math.sqrt(-2 * Math.log(Math.max(r(), 1e-6))) * Math.cos(2 * Math.PI * r());

/* ───────────── 0 · brain ───────────── */
export const BRAIN_BEAD = 0.0232;

/** Reads the file grown by scripts/build-brain.mjs. Also returns surface normals for lighting. */
export function brain(count: number, file: ArrayBuffer, rand: () => number): Cloud & { normals: Int8Array } {
  const dv = new DataView(file);
  const total = Math.min(count, Math.floor(file.byteLength / 12));
  const b = new Builder(count);
  const normals = new Int8Array(count * 4);
  for (let k = 0; k < count; k++) {
    const o = (k % total) * 12;
    const h = dv.getUint8(o + 9) / 255;
    const part = dv.getUint8(o + 10);
    const jitter = (rand() - 0.5) * 0.12;
    const c =
      part === 0
        ? rand() < 0.03 && h > 0.6
          ? lerp3(C.amber, C.honey, rand())
          : ramp([C.abyss, C.deep, C.cobalt, C.azure, C.sky, C.mist], 0.04 + h * 0.86 + jitter)
        : ramp([C.deep, C.cobalt, C.azure, C.sky], 0.1 + h * 0.85 + jitter);
    b.put(
      dv.getInt16(o, true) / 20000,
      dv.getInt16(o + 2, true) / 20000 + 0.08,
      dv.getInt16(o + 4, true) / 20000 + 0.05,
      h,
      c,
      BRAIN_BEAD * (part === 0 ? 1 : 0.86),
    );
    normals[k * 4] = dv.getInt8(o + 6);
    normals[k * 4 + 1] = dv.getInt8(o + 7);
    normals[k * 4 + 2] = dv.getInt8(o + 8);
  }
  return { pos: b.pos, col: b.col, normals };
}

/* ───────────── 1 + 2 · neural network (start and end point of every bead) ───────────── */
export const NET_LAYERS: { x: number; rows: number; cols: number; w: number; h: number }[] = [
  { x: -1.2, rows: 5, cols: 5, w: 1.25, h: 1.25 },
  { x: -0.4, rows: 4, cols: 4, w: 0.98, h: 0.98 },
  { x: 0.4, rows: 4, cols: 4, w: 0.98, h: 0.98 },
  { x: 1.2, rows: 3, cols: 1, w: 0, h: 0.86 },
];

function netNodes() {
  return NET_LAYERS.map((l) => {
    const nodes: [number, number, number][] = [];
    for (let r = 0; r < l.rows; r++)
      for (let c = 0; c < l.cols; c++)
        nodes.push([l.x, l.rows > 1 ? (r / (l.rows - 1) - 0.5) * l.h : 0, l.cols > 1 ? (c / (l.cols - 1) - 0.5) * l.w : 0]);
    return nodes;
  });
}

/** Beads either sit in a node or stream along an edge from one layer to the next, for ever. */
export function network(count: number, rand: () => number): { from: Cloud; to: Cloud } {
  const layers = netNodes();
  const nodes = layers.flat();
  const edges: [number[], number[], number][] = [];
  layers.slice(0, -1).forEach((layer, l) => {
    const next = layers[l + 1];
    for (const a of layer) {
      const near = [...next].sort((p, q) => Math.hypot(p[1] - a[1], p[2] - a[2]) - Math.hypot(q[1] - a[1], q[2] - a[2]));
      const picks = new Set([near[0], near[1], near[Math.floor(rand() * near.length)], near[Math.floor(rand() * near.length)]]);
      for (const b of picks) edges.push([a, b, rand()]);
    }
  });
  const from = new Builder(count);
  const to = new Builder(count);
  const inNodes = Math.floor(count * 0.42);
  const perEdge = Math.ceil((count - inNodes) / edges.length);
  for (let i = 0; i < count; i++) {
    if (i < inNodes) {
      const n = nodes[i % nodes.length];
      const k = Math.floor(i / nodes.length);
      const per = Math.ceil(inNodes / nodes.length);
      const y = 1 - (2 * (k + 0.5)) / per;
      const s = Math.sqrt(1 - y * y);
      const out = n[0] === NET_LAYERS[3].x;
      const R = out ? 0.13 : 0.082;
      const p = [n[0] + Math.cos(GOLDEN * k) * s * R, n[1] + y * R, n[2] + Math.sin(GOLDEN * k) * s * R];
      const c = out ? lerp3(C.amber, C.honey, rand() * 0.9) : ramp(COOL, 0.5 + y * 0.24 + (rand() - 0.5) * 0.16);
      const r = out ? 0.026 : 0.0172;
      from.put(p[0], p[1], p[2], -1, c, r);
      to.put(p[0], p[1], p[2], 0, c, r);
    } else {
      // Each edge is a wire of evenly spaced beads; two amber packets run along it.
      const e = i - inNodes;
      const [a, b, phase] = edges[Math.floor(e / perEdge) % edges.length];
      const t = (e % perEdge) / perEdge;
      const behind = 1 - ((t * 2) % 1); // 0 at the packet's head, 1 just before the next one
      const c = behind < 0.09 ? C.honey : behind < 0.2 ? lerp3(C.honey, C.sky, (behind - 0.09) / 0.11) : ramp([C.sky, C.mist, C.pearl], (behind - 0.2) / 0.8);
      const r = 0.0062 + 0.0115 * Math.exp(-behind * 9);
      from.put(a[0], a[1], a[2], (t + phase) % 1, c, r);
      to.put(b[0], b[1], b[2], 0.075, c, r);
    }
  }
  return { from: { pos: from.pos, col: from.col }, to: { pos: to.pos, col: to.col } };
}

/* ───────────── 3 · fuzzy wave (height and colour are computed in the shader) ───────────── */
export function wave(count: number): Cloud {
  const b = new Builder(count);
  const nx = Math.round(Math.sqrt(count * 1.55));
  const nz = Math.ceil(count / nx);
  for (let i = 0; i < count; i++) {
    const row = Math.floor(i / nx);
    const x = ((i % nx) + (row % 2) * 0.5) / nx;
    b.put((x - 0.5) * 3.4, 0, (row / nz - 0.5) * 2.2, 0, C.azure, 0.0142);
  }
  return b;
}

/* ───────────── 4 · DNA helix ───────────── */
export function helix(count: number, rand: () => number): Cloud {
  const b = new Builder(count);
  const TURNS = 2.1, H = 2.35, R = 0.46;
  const strand = Math.floor(count * 0.33);
  const at = (t: number, side: number) => {
    const a = t * TURNS * Math.PI * 2 + side * 2.35;
    return [Math.cos(a) * R, (t - 0.5) * H, Math.sin(a) * R] as const;
  };
  for (let side = 0; side < 2; side++) {
    for (let i = 0; i < strand; i++) {
      const t = (i + 0.5) / strand;
      const p = at(t, side);
      const a = t * TURNS * Math.PI * 2 + side * 2.35;
      const u = i * GOLDEN;
      const tube = 0.082 * (0.82 + 0.18 * Math.sin(t * 130));
      const c = side === 0 ? ramp([C.deep, C.cobalt, C.azure, C.sky], 0.5 + 0.42 * Math.sin(u) + (rand() - 0.5) * 0.2) : ramp([C.azure, C.sky, C.mist, C.pearl], 0.45 + 0.45 * Math.sin(u) + (rand() - 0.5) * 0.2);
      b.put(p[0] + Math.cos(a) * Math.cos(u) * tube, p[1] + Math.sin(u) * tube, p[2] + Math.sin(a) * Math.cos(u) * tube, 0, c, 0.0185);
    }
  }
  const RUNGS = 26;
  while (!b.full) {
    const k = Math.floor(rand() * RUNGS);
    const t = (k + 0.5) / RUNGS;
    const A = at(t, 0), B = at(t, 1);
    const s = rand();
    if (Math.abs(s - 0.5) < 0.03) continue; // the gap where a pair meets
    const u = rand() * Math.PI * 2, r = 0.03;
    const pair = k % 2 === 0;
    const c = s < 0.5 ? (pair ? C.amber : C.cobalt) : pair ? C.honey : C.sky;
    b.put(A[0] + (B[0] - A[0]) * s + Math.cos(u) * r * 0.5, A[1] + Math.sin(u) * r, A[2] + (B[2] - A[2]) * s + Math.cos(u) * r * 0.5, 1, c, 0.0145);
  }
  return b;
}

/* ───────────── 5 · gyroscope: a data torus inside three spinning rings ───────────── */
export function gyro(count: number): Cloud {
  const b = new Builder(count);
  const R = 0.56, r = 0.205;
  const rings = [
    { R: 0.92, rows: 5, c: [C.deep, C.azure] as RGB[] },
    { R: 1.09, rows: 4, c: [C.amber, C.honey] as RGB[] },
    { R: 1.26, rows: 3, c: [C.sky, C.mist] as RGB[] },
  ];
  // Rings are woven bands of evenly spaced beads; everything left over goes to the torus.
  const gap = 0.0265 * b.grow;
  const per = rings.map((g) => Math.round((2 * Math.PI * g.R) / gap));
  const core = count - rings.reduce((n, g, k) => n + g.rows * per[k], 0);
  const around = Math.round(Math.sqrt((core * R) / r));
  const tubeN = Math.ceil(core / around);
  for (let i = 0; i < core; i++) {
    const seg = Math.floor(i / tubeN);
    const u = (seg / around) * Math.PI * 2;
    const v = (((i % tubeN) + (seg % 2) * 0.5) / tubeN) * Math.PI * 2 + u * 2; // twisted like a rope
    const stripe = 0.5 + 0.5 * Math.sin(v * 3 - u * 6);
    const c = stripe > 0.94 ? C.honey : ramp([C.deep, C.cobalt, C.azure, C.sky, C.mist], stripe * 0.95);
    b.put((R + r * Math.cos(v)) * Math.cos(u), r * Math.sin(v), (R + r * Math.cos(v)) * Math.sin(u), 0, c, 0.0172);
  }
  rings.forEach((g, id) => {
    for (let row = 0; row < g.rows; row++)
      for (let k = 0; k < per[id]; k++) {
        const a = ((k + (row % 2) * 0.5) / per[id]) * Math.PI * 2;
        const tick = k % 12 === 0 && row % 2 === 0;
        b.put(Math.cos(a) * g.R, (row - (g.rows - 1) / 2) * gap * 0.87, Math.sin(a) * g.R, id + 1, tick ? C.pearl : lerp3(g.c[0], g.c[1], 0.5 + 0.5 * Math.sin(a * 3 + id)), 0.0146);
      }
  });
  while (!b.full) b.put(0, 0, 0, 0, C.azure, 0.0001, 1);
  return b;
}

/* ───────────── 6 · globe with real coastlines ───────────── */
export function globe(count: number, land: ArrayBuffer, rand: () => number): Cloud {
  const bits = new Uint8Array(land);
  const isLand = (x: number, y: number, z: number) => {
    const lat = Math.asin(y) * (180 / Math.PI);
    const lon = Math.atan2(x, z) * (180 / Math.PI);
    const row = Math.min(179, Math.max(0, Math.floor(90 - lat)));
    const col = (Math.floor(lon + 180) + 360) % 360;
    const i = row * 360 + col;
    return ((bits[i >> 3] >> (i & 7)) & 1) === 1;
  };
  const b = new Builder(count);
  const landTarget = Math.floor(count * 0.54);
  const orbit = Math.floor(count * 0.07);
  const fib = (n: number, k: number) => {
    const y = 1 - (2 * (k + 0.5)) / n;
    const s = Math.sqrt(1 - y * y);
    return [Math.cos(GOLDEN * k) * s, y, Math.sin(GOLDEN * k) * s] as const;
  };
  const M = Math.round(landTarget / 0.262);
  for (let k = 0; k < M && b.i < landTarget; k++) {
    const p = fib(M, k);
    if (p[1] < -0.985 || !isLand(p[0], p[1], p[2])) continue;
    const t = 0.45 + 0.3 * Math.sin(p[0] * 7 + p[1] * 5) + (rand() - 0.5) * 0.5;
    const c = rand() < 0.045 ? lerp3(C.amber, C.honey, rand()) : ramp([C.deep, C.cobalt, C.azure, C.sky], t);
    b.put(p[0], p[1], p[2], 1, c, 0.0188);
  }
  const sea = count - b.i - orbit;
  const S = Math.round(sea / 0.7);
  for (let k = 0; k < S && b.i < count - orbit; k++) {
    const p = fib(S, k);
    if (isLand(p[0], p[1], p[2])) continue;
    b.put(p[0] * 0.985, p[1] * 0.985, p[2] * 0.985, 0, rand() < 0.5 ? C.mist : C.pearl, 0.0085);
  }
  while (!b.full) {
    const id = b.i % 3;
    const a = rand() * Math.PI * 2;
    const R = 1.22 + id * 0.1;
    b.put(Math.cos(a) * R, (rand() - 0.5) * 0.012, Math.sin(a) * R, 2 + id, id === 1 ? C.honey : C.sky, 0.0085 + rand() * 0.006);
  }
  return b;
}

/* ───────────── 7 · starfield ───────────── */
export function stars(count: number, rand: () => number): Cloud {
  const b = new Builder(count);
  while (!b.full) {
    const big = rand();
    // Half of them shrink to nothing here, so the page stays calm. They grow back in the next shape.
    const r = big > 0.985 ? 0.03 + rand() * 0.03 : big > 0.87 ? 0.012 + rand() * 0.012 : big > 0.5 ? 0.005 + rand() * 0.005 : 0;
    const c = rand() < 0.07 ? lerp3(C.amber, C.honey, rand()) : ramp([C.cobalt, C.azure, C.sky, C.mist, C.pearl], rand());
    b.put((rand() - 0.5) * 4.6, (rand() - 0.5) * 3, (rand() - 0.62) * 4, 0, c, r);
  }
  return b;
}

/* ───────────── 8 / 9 · words ───────────── */
/** Spells `text` as a pin-art grid of beads, three deep. Browser only (uses a 2D canvas). */
export function words(count: number, text: string, fontFamily: string, rand: () => number): Cloud {
  const b = new Builder(count);
  const label = text.trim() || "?";
  const cv = document.createElement("canvas");
  const W = (cv.width = 1200);
  const H = (cv.height = 420);
  const ctx = cv.getContext("2d", { willReadFrequently: true })!;
  let size = 340;
  const font = (px: number) => `700 ${px}px ${fontFamily}`;
  ctx.font = font(size);
  size = Math.min(size, (size * (W - 60)) / Math.max(1, ctx.measureText(label).width));
  ctx.font = font(size);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#000";
  ctx.fillText(label, W / 2, H / 2);
  const px = ctx.getImageData(0, 0, W, H).data;
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && px[((y | 0) * W + (x | 0)) * 4 + 3] > 120;
  let area = 0;
  for (let i = 3; i < px.length; i += 16) if (px[i] > 120) area += 4;
  const LAYERS = 3;
  // Hexagonal grid whose spacing makes the word use every bead.
  let step = Math.sqrt((Math.max(area, 400) * LAYERS) / (count * 0.866));
  let spots: [number, number][] = [];
  for (let tries = 0; tries < 6; tries++) {
    spots = [];
    let row = 0;
    for (let y = step / 2; y < H; y += step * 0.866, row++)
      for (let x = (row % 2) * step * 0.5; x < W; x += step) if (inside(x, y)) spots.push([x, y]);
    const total = spots.length * LAYERS;
    if (total <= count && total > count * 0.93) break;
    step *= Math.sqrt(total / (count * 0.97));
  }
  const unit = 2 / W;
  const radius = Math.min(SIZE_MAX, step * unit * 0.56);
  for (let l = 0; l < LAYERS; l++) {
    for (const [x, y] of spots) {
      const nx = (x - W / 2) * unit, ny = -(y - H / 2) * unit;
      const t = 0.5 + ny * 1.9 + (rand() - 0.5) * 0.22;
      const c = l === 0 ? (rand() < 0.03 ? C.honey : ramp([C.cobalt, C.azure, C.sky, C.mist], t)) : ramp([C.abyss, C.deep, C.cobalt], 1 - l * 0.4);
      b.put(nx, ny, (1 - l) * step * unit * 1.05, l, c, radius, 1);
    }
  }
  // Leftover beads drift around the word like dust.
  while (!b.full) b.put((rand() - 0.5) * 2.7, (rand() - 0.5) * 1.1, (rand() - 0.5) * 0.9, 9, rand() < 0.2 ? C.honey : C.sky, 0.004 + rand() * 0.004, 1);
  return b;
}

/* ───────────── bead matching ───────────── */
const spread = (v: number) => {
  let x = v & 1023;
  x = (x | (x << 16)) & 0x030000ff;
  x = (x | (x << 8)) & 0x0300f00f;
  x = (x | (x << 4)) & 0x030c30c3;
  return (x | (x << 2)) & 0x09249249;
};

/** Bead order along a space-filling curve, so neighbours in one shape stay near each other in the next. */
export function curveOrder(pos: Float32Array): Uint32Array {
  const n = pos.length / 4;
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < n; i++)
    for (let k = 0; k < 3; k++) {
      const v = pos[i * 4 + k];
      if (v < min[k]) min[k] = v;
      if (v > max[k]) max[k] = v;
    }
  const code = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const q = [0, 1, 2].map((k) => Math.round(((pos[i * 4 + k] - min[k]) / Math.max(1e-6, max[k] - min[k])) * 1023));
    code[i] = spread(q[0]) + spread(q[1]) * 2 + spread(q[2]) * 4;
  }
  return Uint32Array.from({ length: n }, (_, i) => i).sort((a, b) => code[a] - code[b]);
}

/** Reorders `cloud` so its k-th bead along the curve lands on the reference shape's k-th bead. */
export function match(cloud: Cloud, reference: Uint32Array, order = curveOrder(cloud.pos)): Cloud {
  const pos = new Float32Array(cloud.pos.length);
  const col = new Uint8Array(cloud.col.length);
  for (let k = 0; k < reference.length; k++) {
    const to = reference[k] * 4, from = order[k] * 4;
    for (let c = 0; c < 4; c++) {
      pos[to + c] = cloud.pos[from + c];
      col[to + c] = cloud.col[from + c];
    }
  }
  return { pos, col };
}
