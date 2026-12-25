/**
 * Grows the bead brain used by the 3D background and writes it to
 * public/models/brain.bin.  Run:  node scripts/build-brain.mjs
 *
 * Nothing here is a downloaded model. Each hemisphere starts as a sphere, is
 * pushed into shape by a few blended ellipsoids, and then an activator /
 * inhibitor pattern (the same maths behind zebra stripes) is grown on its
 * surface to make the folds. The result is sampled farthest-point-first, so
 * the first N beads always form a complete, evenly covered brain: phones can
 * simply draw fewer of them.
 *
 * File layout, per bead (12 bytes): int16 x,y,z (÷ 20000) · int8 nx,ny,nz (÷ 127)
 * · uint8 fold height (0 = deep groove, 255 = top of a fold) · uint8 part · 1 pad
 */
import { mkdirSync, writeFileSync } from "node:fs";

const COUNT = Number(process.env.BEADS ?? 16000);
const OUT = new URL("../public/models/brain.bin", import.meta.url);

/* ───────────────── helpers ───────────────── */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smoothstep = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const smin = (a, b, k) => {
  const h = clamp(0.5 + (0.5 * (b - a)) / k, 0, 1);
  return b + (a - b) * h - k * h * (1 - h);
};
const smax = (a, b, k) => -smin(-a, -b, k);

function ellipsoid(p, c, r) {
  const x = (p[0] - c[0]) / r[0], y = (p[1] - c[1]) / r[1], z = (p[2] - c[2]) / r[2];
  const k0 = Math.hypot(x, y, z);
  const k1 = Math.hypot(x / r[0], y / r[1], z / r[2]);
  return k1 < 1e-9 ? -Math.min(...r) : (k0 * (k0 - 1)) / k1;
}
function capsule(p, a, b, ra, rb) {
  const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const ap = [p[0] - a[0], p[1] - a[1], p[2] - a[2]];
  const t = clamp((ap[0] * ab[0] + ap[1] * ab[1] + ap[2] * ab[2]) / (ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2), 0, 1);
  return Math.hypot(ap[0] - ab[0] * t, ap[1] - ab[1] * t, ap[2] - ab[2] * t) - (ra + (rb - ra) * t);
}

/** Icosphere: unit directions, triangles and a neighbour list. */
function icosphere(sub) {
  const t = (1 + Math.sqrt(5)) / 2;
  const v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]]
    .map((p) => { const l = Math.hypot(...p); return p.map((c) => c / l); });
  let f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  for (let s = 0; s < sub; s++) {
    const mid = new Map();
    const m = (a, b) => {
      const key = a < b ? a * 1e7 + b : b * 1e7 + a;
      let i = mid.get(key);
      if (i === undefined) {
        const p = [(v[a][0] + v[b][0]) / 2, (v[a][1] + v[b][1]) / 2, (v[a][2] + v[b][2]) / 2];
        const l = Math.hypot(...p);
        i = v.push(p.map((c) => c / l)) - 1;
        mid.set(key, i);
      }
      return i;
    };
    const nf = [];
    for (const [a, b, c] of f) {
      const ab = m(a, b), bc = m(b, c), ca = m(c, a);
      nf.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]);
    }
    f = nf;
  }
  return { v, f };
}

/* ───────────────── cerebrum ───────────────── */
// Right hemisphere, x > 0 is outward, +y up, +z towards the forehead.
const CENTRE = [0.36, 0.1, -0.02];
function hemisphereSdf(p) {
  let d = ellipsoid(p, [0.33, 0.2, -0.08], [0.4, 0.55, 0.86]); // main dome
  d = smin(d, ellipsoid(p, [0.3, 0.12, 0.52], [0.34, 0.44, 0.46]), 0.16); // frontal lobe
  d = smin(d, ellipsoid(p, [0.27, 0.06, -0.72], [0.28, 0.34, 0.32]), 0.16); // occipital lobe
  d = smin(d, capsule(p, [0.5, -0.27, -0.36], [0.47, -0.36, 0.3], 0.2, 0.175), 0.09); // temporal lobe
  d = smax(d, -(p[1] + 0.33 + 0.12 * smoothstep(0.1, 0.45, p[2]) * -1 + (p[0] > 0.25 ? 0 : 0)) * 0.9 - 0.18, 0.12); // flatter base
  d = smax(d, 0.018 - p[0], 0.05); // flat inner wall: the fissure between the halves
  return d;
}

// The two grooves that make a brain read as a brain, as polylines near the surface.
const SYLVIAN = [[0.4, -0.2, 0.56], [0.64, -0.16, 0.34], [0.72, -0.06, 0.06], [0.72, 0.04, -0.2], [0.68, 0.14, -0.4]];
const CENTRAL = [[0.06, 0.76, -0.16], [0.3, 0.7, -0.09], [0.54, 0.5, 0.0], [0.68, 0.24, 0.1], [0.72, 0.04, 0.17]];
const PARIETO = [[0.05, 0.56, -0.66], [0.2, 0.48, -0.68], [0.34, 0.34, -0.7]];
function polyDist(p, line) {
  let best = Infinity;
  for (let i = 0; i < line.length - 1; i++) best = Math.min(best, capsule(p, line[i], line[i + 1], 0, 0));
  return best;
}

function growHemisphere(seed, sub) {
  const { v, f } = icosphere(sub);
  const n = v.length;
  const rand = rng(seed);
  const pos = new Float64Array(n * 3);
  for (let i = 0; i < n; i++) {
    const d = v[i];
    // March outward from the centre, then bisect.
    let lo = 0, hi = 1.6;
    for (let k = 0; k < 40; k++) {
      const m = (lo + hi) / 2;
      const s = hemisphereSdf([CENTRE[0] + d[0] * m, CENTRE[1] + d[1] * m, CENTRE[2] + d[2] * m]);
      if (s < 0) lo = m; else hi = m;
    }
    pos.set([CENTRE[0] + d[0] * lo, CENTRE[1] + d[1] * lo, CENTRE[2] + d[2] * lo], i * 3);
  }
  // Neighbour table with distance weights so the pattern keeps one wavelength everywhere.
  const nb = Array.from({ length: n }, () => new Set());
  for (const [a, b, c] of f) { nb[a].add(b).add(c); nb[b].add(a).add(c); nb[c].add(a).add(b); }
  const start = new Int32Array(n + 1);
  for (let i = 0; i < n; i++) start[i + 1] = start[i] + nb[i].size;
  const idx = new Int32Array(start[n]);
  const wgt = new Float32Array(start[n]);
  let meanLen = 0;
  for (let i = 0, k = 0; i < n; i++) for (const j of nb[i]) {
    idx[k] = j;
    const l = Math.hypot(pos[i * 3] - pos[j * 3], pos[i * 3 + 1] - pos[j * 3 + 1], pos[i * 3 + 2] - pos[j * 3 + 2]);
    wgt[k++] = l;
    meanLen += l;
  }
  meanLen /= start[n];
  const D = 0.125; // diffusion per step for an average edge
  for (let k = 0; k < wgt.length; k++) wgt[k] = Math.min(0.16, D * (meanLen / Math.max(wgt[k], 1e-6)) ** 2);

  const force = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const p = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
    const g = (d, w) => Math.exp(-((d / w) ** 2));
    force[i] = -1.6 * g(polyDist(p, SYLVIAN), 0.035) - 0.9 * g(polyDist(p, CENTRAL), 0.026) - 0.7 * g(polyDist(p, PARIETO), 0.026);
  }

  // Activator / inhibitor growth: short-range blur minus long-range blur.
  let h = new Float32Array(n).map(() => (rand() - 0.5) * 0.4);
  const blur = (src, steps) => {
    let a = Float32Array.from(src), b = new Float32Array(n);
    for (let s = 0; s < steps; s++) {
      for (let i = 0; i < n; i++) {
        let acc = 0, tw = 0;
        for (let k = start[i]; k < start[i + 1]; k++) { acc += a[idx[k]] * wgt[k]; tw += wgt[k]; }
        b[i] = a[i] * (1 - tw) + acc;
      }
      [a, b] = [b, a];
    }
    return a;
  };
  const wave = 0.158; // fold spacing in model units
  const sig = wave / meanLen / 2.9; // in edge lengths
  const s1 = Math.max(1, Math.round((sig * 0.62) ** 2 / (2 * D * 1.5)));
  const s2 = Math.max(2, Math.round((sig * 1.25) ** 2 / (2 * D * 1.5)));
  const ITER = 90;
  for (let it = 0; it < ITER; it++) {
    const a = blur(h, s1);
    const b = blur(a, s2 - s1);
    let m = 0;
    for (let i = 0; i < n; i++) m = Math.max(m, Math.abs(a[i] - b[i]));
    for (let i = 0; i < n; i++) h[i] = Math.tanh(2.2 * h[i] * 0.55 + (3.2 * (a[i] - b[i])) / (m + 1e-6) + force[i] * 0.8 + 0.06);
  }
  h = blur(h, Math.max(1, Math.round(s1 * 0.45)));

  // Smooth normals of the undisplaced surface, then push folds out and grooves in.
  const nrm = (P) => {
    const N = new Float64Array(n * 3);
    for (const [a, b, c] of f) {
      const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2];
      const wx = P[c * 3] - P[a * 3], wy = P[c * 3 + 1] - P[a * 3 + 1], wz = P[c * 3 + 2] - P[a * 3 + 2];
      const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
      for (const i of [a, b, c]) { N[i * 3] += nx; N[i * 3 + 1] += ny; N[i * 3 + 2] += nz; }
    }
    for (let i = 0; i < n; i++) {
      const l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1;
      N[i * 3] /= l; N[i * 3 + 1] /= l; N[i * 3 + 2] /= l;
    }
    return N;
  };
  const N0 = nrm(pos);
  const height = new Float32Array(n);
  const P1 = new Float64Array(n * 3);
  for (let i = 0; i < n; i++) {
    const t = clamp(h[i] * 0.5 + 0.5, 0, 1);
    const round = Math.pow(smoothstep(0.02, 0.95, t), 0.62); // round tops, tight grooves
    const syl = Math.exp(-((polyDist([pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], SYLVIAN) / 0.045) ** 2));
    const amp = 0.074 * (round - 0.62) - 0.05 * syl;
    height[i] = clamp(round - syl * 0.5, 0, 1);
    for (let k = 0; k < 3; k++) P1[i * 3 + k] = pos[i * 3 + k] + N0[i * 3 + k] * amp;
  }
  return { P: P1, N: nrm(P1), f, height, n };
}

/** Random points on a mesh, area weighted. */
function scatter(mesh, count, rand, keep) {
  const { P, N, f, height } = mesh;
  const cdf = new Float64Array(f.length);
  let acc = 0;
  f.forEach(([a, b, c], i) => {
    const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2];
    const wx = P[c * 3] - P[a * 3], wy = P[c * 3 + 1] - P[a * 3 + 1], wz = P[c * 3 + 2] - P[a * 3 + 2];
    acc += Math.hypot(uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx) / 2;
    cdf[i] = acc;
  });
  const out = [];
  let guard = 0;
  while (out.length < count && guard++ < count * 6) {
    const r = rand() * acc;
    let lo = 0, hi = cdf.length - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (cdf[m] < r) lo = m + 1; else hi = m; }
    const [a, b, c] = f[lo];
    let u = rand(), v = rand();
    if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const w = 1 - u - v;
    const g = (A, k) => A[a * 3 + k] * w + A[b * 3 + k] * u + A[c * 3 + k] * v;
    const p = [g(P, 0), g(P, 1), g(P, 2)];
    const nn = [g(N, 0), g(N, 1), g(N, 2)];
    const h = height[a] * w + height[b] * u + height[c] * v;
    if (keep(p, nn)) out.push([...p, ...nn, h]);
  }
  return { pts: out, area: acc };
}

/* ───────────────── cerebellum + stem ───────────────── */
function blob(sub, centre, shape, displace) {
  const { v, f } = icosphere(sub);
  const n = v.length;
  const P = new Float64Array(n * 3), height = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const base = shape(v[i]);
    const { amp, h } = displace(base, v[i]);
    height[i] = h;
    for (let k = 0; k < 3; k++) P[i * 3 + k] = centre[k] + base[k] * (1 + amp);
  }
  const N = new Float64Array(n * 3);
  for (const [a, b, c] of f) {
    const u = [0, 1, 2].map((k) => P[b * 3 + k] - P[a * 3 + k]), w = [0, 1, 2].map((k) => P[c * 3 + k] - P[a * 3 + k]);
    const q = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    for (const i of [a, b, c]) for (let k = 0; k < 3; k++) N[i * 3 + k] += q[k];
  }
  for (let i = 0; i < n; i++) {
    const l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1;
    for (let k = 0; k < 3; k++) N[i * 3 + k] /= l;
  }
  return { P, N, f, height, n };
}

/* ───────────────── assemble ───────────────── */
console.time("grow");
const SUB = Number(process.env.SUB ?? 6);
const right = growHemisphere(7, SUB);
const leftSrc = growHemisphere(29, SUB); // different folds on each side
console.timeEnd("grow");
const mirror = (m) => {
  const P = Float64Array.from(m.P), N = Float64Array.from(m.N);
  for (let i = 0; i < m.n; i++) { P[i * 3] *= -1; N[i * 3] *= -1; }
  return { ...m, P, N };
};
const left = mirror(leftSrc);

const lobe = (sx) => blob(5, [sx * 0.24, -0.36, -0.66], ([x, y, z]) => [x * 0.3, y * 0.225, z * 0.27], (b) => {
  const s = Math.sin((b[1] + Math.abs(b[0]) * 0.18) * 118);
  return { amp: 0.045 * s, h: 0.35 + 0.35 * s };
});
const stem = blob(5, [0, 0, 0], ([x, y, z]) => {
  const t = (1 - y) / 2; // 0 top → 1 bottom
  const r = 0.135 - 0.045 * t + 0.035 * Math.exp(-(((t - 0.32) / 0.14) ** 2));
  const l = Math.hypot(x, z) || 1;
  const ring = Math.sqrt(Math.max(0, 1 - y ** 8));
  return [(x / l) * r * ring, -0.3 - t * 0.74, -0.24 - t * 0.2 + (z / l) * r * ring];
}, (b) => ({ amp: 0, h: 0.45 + 0.2 * Math.sin(b[1] * 40) }));

const rand = rng(4242);
const inFissure = (p, n, s) => p[0] * s < 0.045 && n[0] * s < -0.35; // hidden inner walls
const cands = [
  [scatter(right, 95000, rand, (p, n) => !inFissure(p, n, 1)), 0],
  [scatter(left, 95000, rand, (p, n) => !inFissure(p, n, -1)), 0],
  [scatter(lobe(1), 20000, rand, (p) => hemisphereSdf([Math.abs(p[0]), p[1], p[2]]) > -0.02), 1],
  [scatter(lobe(-1), 20000, rand, (p) => hemisphereSdf([Math.abs(p[0]), p[1], p[2]]) > -0.02), 1],
  [scatter(stem, 9000, rand, (p) => p[1] < -0.34), 2],
];
const all = [];
for (const [{ pts }, part] of cands) for (const p of pts) all.push([...p, part]);
console.log("candidates", all.length);

// Farthest-point ordering: a progressive, evenly spread sample.
const M = all.length;
const X = new Float32Array(M), Y = new Float32Array(M), Z = new Float32Array(M), dist = new Float32Array(M).fill(1e9);
all.forEach((p, i) => { X[i] = p[0]; Y[i] = p[1]; Z[i] = p[2]; });
console.time("spread");
const order = [];
let cur = 0;
for (let k = 0; k < COUNT; k++) {
  order.push(cur);
  const cx = X[cur], cy = Y[cur], cz = Z[cur];
  let far = -1, fi = 0;
  for (let i = 0; i < M; i++) {
    const dx = X[i] - cx, dy = Y[i] - cy, dz = Z[i] - cz;
    const d = dx * dx + dy * dy + dz * dz;
    if (d < dist[i]) dist[i] = d;
    if (dist[i] > far) { far = dist[i]; fi = i; }
  }
  cur = fi;
  if (k === COUNT - 1) console.log("bead spacing", Math.sqrt(far).toFixed(4));
}
console.timeEnd("spread");

const buf = Buffer.alloc(COUNT * 12);
order.forEach((i, k) => {
  const [x, y, z, nx, ny, nz, h, part] = all[i];
  const o = k * 12;
  const l = Math.hypot(nx, ny, nz) || 1;
  buf.writeInt16LE(Math.round(clamp(x, -1.6, 1.6) * 20000), o);
  buf.writeInt16LE(Math.round(clamp(y, -1.6, 1.6) * 20000), o + 2);
  buf.writeInt16LE(Math.round(clamp(z, -1.6, 1.6) * 20000), o + 4);
  buf.writeInt8(Math.round((nx / l) * 127), o + 6);
  buf.writeInt8(Math.round((ny / l) * 127), o + 7);
  buf.writeInt8(Math.round((nz / l) * 127), o + 8);
  buf.writeUInt8(Math.round(clamp(h, 0, 1) * 255), o + 9);
  buf.writeUInt8(part, o + 10);
});
mkdirSync(new URL(".", OUT), { recursive: true });
writeFileSync(OUT, buf);
console.log(`wrote ${COUNT} beads, ${(buf.length / 1024).toFixed(0)} KB`);
