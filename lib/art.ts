import { drawBead } from "./beads";
import { fade, mix, palette, type Tone } from "./palette";
import { mulberry32 } from "./random";
import type { EventArt, EventCategory } from "@/types";

/**
 * Poster artwork, one idea per kind of event, drawn from the same glossy beads
 * as the 3D background. `make` lays a picture out for a size and a seed and
 * returns a function that draws it at any moment in time.
 */
type G = CanvasRenderingContext2D;
type Draw = (g: G, t: number) => void;
export interface Artwork {
  /** Shown behind the canvas until it has painted. */
  background: string;
  make: (w: number, h: number, rand: () => number) => Draw;
}

const TAU = Math.PI * 2;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const pick = <T,>(list: readonly T[], r: number) => list[Math.floor(r * list.length) % list.length];
const linear = (g: G, x0: number, y0: number, x1: number, y1: number, ...stops: string[]) => {
  const f = g.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((c, i) => f.addColorStop(i / (stops.length - 1), c));
  return f;
};
const radial = (g: G, x: number, y: number, r: number, ...stops: string[]) => {
  const f = g.createRadialGradient(x, y, 0, x, y, r);
  stops.forEach((c, i) => f.addColorStop(i / (stops.length - 1), c));
  return f;
};

/** A ball of beads, lit from the top left. */
function ball(n: number, spin: number) {
  return Array.from({ length: n }, (_, i) => {
    const y = 1 - ((i + 0.5) / n) * 2, r = Math.sqrt(1 - y * y), a = i * GOLDEN + spin;
    return { x: Math.cos(a) * r, y, z: Math.sin(a) * r, i };
  }).filter((p) => p.z > -0.25).sort((a, b) => a.z - b.z);
}

/* ───────────── Hackathon: sparks flying off a glowing core ───────────── */
const forge: Artwork = {
  background: `radial-gradient(circle at 40% 58%, #FFE9BF, ${palette.gold} 45%, ${palette.amber})`,
  make(w, h, rand) {
    const u = Math.sqrt(w * h) / 100, far = Math.hypot(w, h);
    const cx = w * (0.36 + rand() * 0.12), cy = h * (0.54 + rand() * 0.1);
    const tones: Tone[] = ["cobalt", "white", "azure", "white", "ink", "cobalt"];
    const sparks = Array.from({ length: 150 }, (_, i) => ({
      a: i * GOLDEN + rand() * 0.5, at: rand(), speed: 0.035 + rand() * 0.06, r: u * (0.5 + rand() ** 3 * 3.4), tone: pick(tones, rand()), bend: (rand() - 0.5) * 0.5,
    })).sort((a, b) => a.r - b.r);
    const rays = Array.from({ length: 26 }, () => ({ a: rand() * TAU, wide: 0.012 + rand() * 0.05, long: 0.5 + rand() * 0.6 }));
    return (g, t) => {
      g.fillStyle = radial(g, cx, cy, far * 0.75, "#FFF4DA", "#FDC766", palette.gold, palette.amber, "#B65F05");
      g.fillRect(0, 0, w, h);
      g.fillStyle = fade(palette.white, 0.16);
      for (const ray of rays) {
        const a = ray.a + t * 0.05, l = far * ray.long;
        g.beginPath();
        g.moveTo(cx, cy);
        g.lineTo(cx + Math.cos(a - ray.wide) * l, cy + Math.sin(a - ray.wide) * l);
        g.lineTo(cx + Math.cos(a + ray.wide) * l, cy + Math.sin(a + ray.wide) * l);
        g.fill();
      }
      g.lineCap = "round";
      for (const s of sparks) {
        const life = (s.at + t * s.speed) % 1, d = far * (0.1 + life ** 1.3 * 0.66), a = s.a + s.bend * life;
        const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d, r = s.r * (0.35 + life * 1.1);
        const back = r * 2 + d * 0.16 * life;
        g.strokeStyle = fade(palette[s.tone], 0.38 * smooth(0, 0.12, life));
        g.lineWidth = r * 0.7;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x - Math.cos(a) * back, y - Math.sin(a) * back);
        g.stroke();
        drawBead(g, x, y, r * smooth(0, 0.1, life), s.tone);
      }
      const R = u * 17;
      g.fillStyle = radial(g, cx, cy, R * 2.1, "rgb(255 255 255 / 0.95)", "rgb(255 255 255 / 0.5)", "rgb(255 255 255 / 0)");
      g.fillRect(cx - R * 2.1, cy - R * 2.1, R * 4.2, R * 4.2);
      for (const p of ball(210, t * 0.35)) drawBead(g, cx + p.x * R, cy + p.y * R, R * 0.145 * (0.72 + p.z * 0.34), p.i % 9 === 0 ? "gold" : p.i % 4 === 0 ? "azure" : "cobalt");
    };
  },
};

/* ───────────── Fuzzy logic: soft overlapping ideas ───────────── */
const membership: Artwork = {
  background: "linear-gradient(160deg, #F4FAFE, #CFE9F8)",
  make(w, h, rand) {
    const u = Math.sqrt(w * h) / 100, floor = h * 1.02;
    const hills = [
      { c: 0.02, s: 0.17, top: 0.52, tone: "sky" },
      { c: 0.27, s: 0.15, top: 0.72, tone: "azure" },
      { c: 0.52, s: 0.14, top: 0.84, tone: "cobalt" },
      { c: 0.76, s: 0.15, top: 0.68, tone: "gold" },
      { c: 1.0, s: 0.17, top: 0.56, tone: "amber" },
    ].map((k) => ({ ...k, tone: k.tone as Tone, c: k.c + (rand() - 0.5) * 0.05, top: k.top + (rand() - 0.5) * 0.12, at: rand() * TAU }));
    return (g, t) => {
      g.fillStyle = linear(g, 0, 0, w * 0.4, h, "#F6FBFE", "#CDE8F8");
      g.fillRect(0, 0, w, h);
      const order = [0, 4, 1, 3, 2];
      for (const k of order) {
        const hill = hills[k];
        const c = (hill.c + Math.sin(t * 0.5 + hill.at) * 0.025) * w, s = hill.s * Math.max(w, h * 0.8);
        const top = hill.top * h * (1 + Math.sin(t * 0.7 + hill.at * 2) * 0.03);
        const at = (x: number) => floor - Math.exp(-(((x - c) / s) ** 2)) * top;
        g.beginPath();
        g.moveTo(-2, floor);
        for (let x = -2; x <= w + 4; x += 4) g.lineTo(x, at(x));
        g.lineTo(w + 4, floor);
        g.closePath();
        g.fillStyle = fade(palette.white, 0.5); // keeps blue over amber from turning muddy
        g.fill();
        g.fillStyle = linear(g, 0, floor - top, 0, floor, fade(palette[hill.tone], 0.88), fade(palette[hill.tone], 0.4));
        g.fill();
        g.save();
        g.clip();
        // Halftone: truest at the top of the hill.
        g.fillStyle = fade(palette.white, 0.5);
        const step = u * 2.6;
        g.beginPath();
        for (let row = 0, y = floor - top; y < floor; y += step * 0.86, row++) {
          for (let x = c - s * 2.2 + (row % 2 ? step / 2 : 0); x < c + s * 2.2; x += step) {
            const r = step * 0.44 * (1 - (y - (floor - top)) / top) ** 0.8;
            if (r < 0.3 || at(x) > y + r) continue;
            g.moveTo(x + r, y);
            g.arc(x, y, r, 0, TAU);
          }
        }
        g.fill();
        g.restore();
        g.strokeStyle = palette.white;
        g.lineWidth = Math.max(1.5, u * 0.42);
        g.beginPath();
        for (let x = -2; x <= w + 4; x += 4) g.lineTo(x, at(x));
        g.stroke();
        const ride = c + Math.sin(t * 0.8 + hill.at) * s * 0.9;
        drawBead(g, ride, at(ride) - u * 3.1, u * 3.4, k === 2 ? "gold" : hill.tone);
      }
    };
  },
};

/* ───────────── Evolution: a family tree with one winning line ───────────── */
const evolution: Artwork = {
  background: `linear-gradient(145deg, ${palette.azure}, ${palette.cobalt} 45%, ${palette.navy})`,
  make(w, h, rand) {
    const u = Math.sqrt(w * h) / 100, DEPTH = 6;
    interface Node { x: number; y: number; depth: number; parent: Node | null; best: boolean; phase: number }
    const wide = w > h * 1.15;
    const place = (along: number, across: number) => (wide ? { x: w * (0.05 + along * 0.86), y: h * across } : { x: w * across, y: h * (0.95 - along * 0.86) });
    const root: Node = { ...place(0, 0.5), depth: 0, parent: null, best: true, phase: 0 };
    const all: Node[] = [root];
    let row = [root];
    for (let d = 1; d <= DEPTH; d++) {
      const size = Math.min(26, Math.round(1.9 ** d) + 1);
      const spread = Math.min(1.1, 0.24 + d * 0.17);
      const next = Array.from({ length: size }, (_, i) => {
        const across = 0.5 + ((i + 0.5) / size - 0.5) * spread + (rand() - 0.5) * 0.03;
        const parent = row[Math.min(row.length - 1, Math.floor((i / size) * row.length))];
        return { ...place(d / DEPTH - rand() * 0.05, across), depth: d, parent, best: false, phase: rand() } satisfies Node;
      });
      const line = next.filter((n) => n.parent?.best);
      const middle = (n: Node) => Math.abs((wide ? n.y / h : n.x / w) - 0.54 + (d % 2) * 0.07);
      const heir: Node | undefined = line.sort((a, b) => middle(a) - middle(b))[0];
      if (heir) heir.best = true;
      all.push(...next);
      row = next;
    }
    const curve = (n: Node, k: number) => {
      const p = n.parent!, m = 1 - k;
      const [ax, ay] = wide ? [(p.x + n.x) / 2, p.y] : [p.x, (p.y + n.y) / 2];
      const [bx, by] = wide ? [(p.x + n.x) / 2, n.y] : [n.x, (p.y + n.y) / 2];
      return [m ** 3 * p.x + 3 * m * m * k * ax + 3 * m * k * k * bx + k ** 3 * n.x, m ** 3 * p.y + 3 * m * m * k * ay + 3 * m * k * k * by + k ** 3 * n.y];
    };
    const winners = all.filter((n) => n.best && n.parent);
    const last = winners.at(-1)!;
    const stars = Array.from({ length: 70 }, () => ({ x: rand() * w, y: rand() * h, r: u * (0.15 + rand() * 0.35) }));
    return (g, t) => {
      g.fillStyle = linear(g, 0, 0, w * 0.7, h, "#0B93D6", palette.cobalt, palette.navy);
      g.fillRect(0, 0, w, h);
      g.fillStyle = radial(g, last.x, last.y, u * 46, fade(palette.gold, 0.5), fade(palette.gold, 0));
      g.fillRect(0, 0, w, h);
      g.fillStyle = fade(palette.white, 0.35);
      for (const s of stars) g.fillRect(s.x, s.y, s.r, s.r);
      g.lineCap = "round";
      const branch = (n: Node) => {
        g.beginPath();
        for (let k = 0; k <= 1.001; k += 1 / 14) g.lineTo(...(curve(n, k) as [number, number]));
        g.stroke();
      };
      for (const n of all) {
        if (!n.parent || n.best) continue;
        g.strokeStyle = fade(palette.ice, 0.55 - n.depth * 0.045);
        g.lineWidth = u * (1.5 - n.depth * 0.19);
        branch(n);
      }
      for (const n of winners) {
        g.strokeStyle = palette.gold;
        g.lineWidth = u * (2.3 - n.depth * 0.17);
        branch(n);
      }
      for (const n of all) {
        const wob = 1 + Math.sin(t * 1.4 + n.phase * TAU) * 0.08;
        const r = u * (n.depth === DEPTH ? 1.75 : 2.5 - n.depth * 0.17) * wob;
        drawBead(g, n.x, n.y, n.best ? r * 1.45 : r, n.best ? "gold" : n.depth === DEPTH ? "white" : "sky");
      }
      drawBead(g, last.x, last.y, u * 5.6 * (1 + Math.sin(t * 2) * 0.04), "gold");
      const run = (t * 0.9 + 0.4) % winners.length, n = winners[Math.floor(run)];
      const [x, y] = curve(n, run % 1);
      drawBead(g, x, y, u * 1.7, "white");
    };
  },
};

/* ───────────── Computer vision: an eye made of dots ───────────── */
const vision: Artwork = {
  background: `linear-gradient(150deg, ${palette.sky}, ${palette.azure} 50%, ${palette.cobalt})`,
  make(w, h, rand) {
    const u = Math.sqrt(w * h) / 100, cx = w * 0.5, cy = h * 0.5;
    const R = Math.min(w * 0.3, h * 0.36), step = R / 9.5;
    const petals = 9 + Math.floor(rand() * 7), twist = (rand() - 0.5) * 0.5, phase = rand() * TAU;
    const lidW = Math.min(w * 0.62, R * 2.5), lidH = R * 1.34;
    const rings: { r: number; a: number; s: number; k: number }[] = [];
    for (let k = 0, r = R * 0.42; r < Math.hypot(w, h) / 2 + step; k++, r += step * 0.93) {
      const n = Math.max(8, Math.round((TAU * r) / step));
      for (let i = 0; i < n; i++) rings.push({ r, a: ((i + (k % 2) / 2) / n) * TAU, s: rand(), k });
    }
    return (g, t) => {
      g.fillStyle = linear(g, 0, 0, w * 0.6, h, "#49C2F8", palette.azure, palette.cobalt);
      g.fillRect(0, 0, w, h);
      const lx = Math.sin(t * 0.9) * R * 0.2, ly = Math.sin(t * 0.63 + 1) * R * 0.07;
      const open = 1 - 0.92 * smooth(0.992, 1, Math.abs(Math.sin(t * 0.55 + 0.6)));
      const lid = (x: number) => lidH * open * (1 - (x / lidW) ** 2);
      // The white of the eye
      g.beginPath();
      for (let x = -lidW; x <= lidW; x += lidW / 40) g.lineTo(cx + x, cy - lid(x));
      for (let x = lidW; x >= -lidW; x -= lidW / 40) g.lineTo(cx + x, cy + lid(x));
      g.closePath();
      g.fillStyle = "#F4FAFE";
      g.fill();
      for (const p of rings) {
        const dx = Math.cos(p.a) * p.r, dy = Math.sin(p.a) * p.r;
        const inIris = p.r < R;
        const x = dx + (inIris ? lx : 0), y = dy + (inIris ? ly : 0);
        const inside = Math.abs(x) < lidW && Math.abs(y) < lid(x) - step * 0.2;
        if (inIris) {
          if (!inside) continue;
          const wave = 0.5 + 0.5 * Math.sin(p.a * petals + p.r * twist + phase + t * 0.6);
          const tone: Tone = p.r < R * 0.56 ? "gold" : wave > 0.62 ? "sky" : p.r > R * 0.9 ? "ink" : "cobalt";
          drawBead(g, cx + x, cy + y, step * (0.36 + wave * 0.17), tone);
        } else if (!inside) {
          // Ripples of dots around the eye, fading outward
          const gap = Math.max(0, Math.hypot(dx / lidW, dy / lidH) - 1);
          const r = step * 0.42 * Math.exp(-gap * 1.15) * (0.75 + 0.25 * Math.sin(p.r / step - t * 2));
          if (r < 0.35) continue;
          g.fillStyle = fade(palette.white, 0.75 * Math.exp(-gap * 0.7));
          g.beginPath();
          g.arc(cx + dx, cy + dy, r, 0, TAU);
          g.fill();
        }
      }
      if (open > 0.4) drawBead(g, cx + lx, cy + ly, R * 0.41, "ink");
      // Viewfinder
      const fx = Math.min(w * 0.42, lidW * 1.1), fy = Math.min(h * 0.4, R * 1.28), c = u * 7;
      g.strokeStyle = palette.white;
      g.lineWidth = u * 0.9;
      g.lineCap = "round";
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
        g.beginPath();
        g.moveTo(cx + sx * fx, cy + sy * (fy - c));
        g.lineTo(cx + sx * fx, cy + sy * fy);
        g.lineTo(cx + sx * (fx - c), cy + sy * fy);
        g.stroke();
      }
    };
  },
};

/* ───────────── Generative AI: a flower settling out of noise ───────────── */
const diffusion: Artwork = {
  background: "linear-gradient(140deg, #FFFFFF, #E3F1FA)",
  make(w, h, rand) {
    const u = Math.sqrt(w * h) / 100;
    const cx = w * 0.54, cy = h * 0.5, R = Math.min(w * 0.44, h * 0.46), N = 620;
    const petals = 5 + Math.floor(rand() * 4), turn = rand() * TAU;
    const dots = Array.from({ length: N }, (_, i) => {
      const q = (i + 0.5) / N, a = i * GOLDEN + turn;
      const petal = 0.5 + 0.5 * Math.cos(a * petals - Math.sqrt(q) * 2.4);
      const r = Math.sqrt(q) * R * (0.78 + 0.3 * petal * smooth(0.25, 1, q));
      const tone: Tone = q < 0.1 ? "ink" : q < 0.26 ? "gold" : petal > 0.6 ? "azure" : petal > 0.28 ? "cobalt" : "sky";
      return { x: Math.cos(a) * r, y: Math.sin(a) * r, nx: (rand() - 0.5) * w * 1.25, ny: (rand() - 0.5) * h * 1.25, s: u * (0.95 + petal * 0.75) * (q < 0.1 ? 0.8 : 1), tone, grey: rand() < 0.5 };
    });
    return (g, t) => {
      g.fillStyle = linear(g, 0, 0, w, h, "#FFFFFF", "#DDEFFA");
      g.fillRect(0, 0, w, h);
      const sweep = w * (0.36 + 0.28 * Math.sin(t * 0.55 - 0.3)); // everything left of this is still noise
      for (const d of dots) {
        const settled = smooth(sweep - w * 0.36, sweep + w * 0.1, cx + d.x * 1.2 - w * 0.02);
        const k = settled * settled;
        const x = cx + d.nx + (d.x - d.nx) * k, y = cy + d.ny + (d.y - d.ny) * k;
        const r = d.s * (0.34 + 0.72 * k);
        if (k < 0.6) {
          g.globalAlpha = 0.45 + k;
          drawBead(g, x, y, r, d.grey ? "ice" : d.tone);
          g.globalAlpha = 1;
        } else drawBead(g, x, y, r, d.tone);
      }
    };
  },
};

/* ───────────── Swarms: a murmuration of darts ───────────── */
const swarm: Artwork = {
  background: "linear-gradient(200deg, #FFF3DC, #FBC870)",
  make(w, h, rand) {
    const u = Math.sqrt(w * h) / 100;
    const f1 = 0.9 + rand() * 0.5, f2 = 1.5 + rand() * 0.8, p1 = rand() * TAU, p2 = rand() * TAU;
    const birds = Array.from({ length: 860 }, () => {
      const g = () => (rand() + rand() + rand() - 1.5) / 1.5;
      return { along: rand(), off: g(), lift: g(), s: 0.55 + rand() ** 2 * 1.7, tone: rand() < 0.1 ? "white" : rand() < 0.42 ? "cobalt" : rand() < 0.75 ? "azure" : "ink" } as const;
    }).sort((a, b) => a.s - b.s);
    // The flock streams along a ribbon that keeps folding.
    const spine = (k: number, t: number) => [
      w * (-0.12 + k * 1.24),
      h * (0.5 + 0.23 * Math.sin(k * TAU * f1 * 0.72 + p1 + t * 0.25) + 0.09 * Math.sin(k * TAU * f2 + p2 - t * 0.4)),
    ];
    return (g, t) => {
      g.fillStyle = linear(g, w, 0, 0, h, "#FFF6E3", "#FDD48B", palette.gold);
      g.fillRect(0, 0, w, h);
      g.fillStyle = radial(g, w * 0.8, h * 0.18, u * 20, "#FFFFFF", "rgb(255 255 255 / 0.6)", "rgb(255 255 255 / 0)");
      g.fillRect(0, 0, w, h);
      for (const b of birds) {
        const k = (b.along + t * 0.028 * (0.8 + b.s * 0.3)) % 1;
        const [x, y] = spine(k, t), [x2, y2] = spine(k + 0.01, t);
        const a = Math.atan2(y2 - y, x2 - x);
        const breadth = h * (0.09 + 0.3 * (0.5 + 0.5 * Math.sin(k * TAU * 1.3 + p2 + t * 0.2)));
        const px = x - Math.sin(a) * b.off * breadth + b.lift * u * 3, py = y + Math.cos(a) * b.off * breadth;
        const s = u * b.s * 1.3, flap = 0.62 + 0.22 * Math.sin(t * 7 + b.along * 90);
        g.save();
        g.translate(px, py);
        g.rotate(a + b.lift * 0.35);
        g.fillStyle = palette[b.tone];
        g.beginPath();
        g.moveTo(s * 1.7, 0);
        g.lineTo(-s, s * flap * 1.25);
        g.lineTo(-s * 0.45, 0);
        g.lineTo(-s, -s * flap * 1.25);
        g.fill();
        g.restore();
      }
    };
  },
};

/* ───────────── Competitions: a landscape to climb ───────────── */
const ridge: Artwork = {
  background: `linear-gradient(180deg, ${palette.cobalt}, ${palette.azure})`,
  make(w, h, rand) {
    const u = Math.sqrt(w * h) / 100, ROWS = 21;
    const peaks = Array.from({ length: 7 }, () => ({ x: 0.14 + rand() * 0.72, row: 0.34 + rand() * 0.66, s: 0.05 + rand() * 0.09, up: 0.35 + rand() * 0.65, at: rand() * TAU }));
    const ripple = Array.from({ length: 4 }, () => ({ f: 5 + rand() * 16, a: 0.012 + rand() * 0.012, p: rand() * TAU }));
    const height = (x: number, row: number, t: number) => {
      let y = 0;
      for (const p of peaks) y += p.up * (1 + Math.sin(t * 0.8 + p.at) * 0.12) * Math.exp(-(((x - p.x) / p.s) ** 2)) * Math.exp(-(((row - p.row) / 0.17) ** 2));
      for (const r of ripple) y += r.a * Math.sin(x * r.f + r.p + row * 7 + t);
      return y * smooth(0, 0.12, x) * smooth(1, 0.88, x);
    };
    // Scale the range so its summit always lands just inside the frame.
    let top = 0.01;
    for (let i = 0; i < ROWS; i++) for (let x = 0; x <= 1; x += 1 / 60) top = Math.max(top, height(x, i / (ROWS - 1), 0) / (0.36 + (i / (ROWS - 1)) * 0.58 - 0.2));
    const amp = h / (top * 1.1);
    return (g, t) => {
      g.fillStyle = linear(g, 0, 0, 0, h, "#0B93D6", palette.cobalt);
      g.fillRect(0, 0, w, h);
      const flag = { x: 0, y: h, v: -1 };
      for (let i = 0; i < ROWS; i++) {
        const row = i / (ROWS - 1), base = h * (0.36 + row * 0.58);
        const line: [number, number][] = [];
        for (let x = 0; x <= 1.0001; x += 1 / 90) {
          const v = height(x, row, t);
          line.push([x * w, base - v * amp]);
          if (v > flag.v) Object.assign(flag, { x: x * w, y: base - v * amp, v });
        }
        g.beginPath();
        line.forEach((p) => g.lineTo(...p));
        g.lineTo(w, h);
        g.lineTo(0, h);
        g.closePath();
        g.fillStyle = mix("#0A7FBF", palette.navy, row);
        g.fill();
        g.beginPath();
        line.forEach((p) => g.lineTo(...p));
        g.strokeStyle = mix(palette.ice, palette.white, row);
        g.globalAlpha = 0.5 + row * 0.5;
        g.lineWidth = u * (0.32 + row * 0.42);
        g.stroke();
        g.globalAlpha = 1;
      }
      g.fillStyle = radial(g, flag.x, flag.y, u * 16, fade(palette.gold, 0.6), fade(palette.gold, 0));
      g.fillRect(flag.x - u * 16, flag.y - u * 16, u * 32, u * 32);
      drawBead(g, flag.x, flag.y - u * 3.6, u * 4.2, "gold");
    };
  },
};

export const artworks: Record<EventArt, Artwork> = { forge, membership, evolution, vision, diffusion, swarm, ridge };

const byCategory: Record<EventCategory, EventArt> = { Hackathon: "forge", Workshop: "membership", "Tech Talk": "evolution", Competition: "ridge" };

export const artFor = (art?: EventArt, category?: EventCategory): EventArt => art ?? (category ? byCategory[category] : undefined) ?? "forge";

/** Lay out one picture. `zoom` above 1 crops in, for close-up variations. */
export function layOut(art: EventArt, w: number, h: number, seed: number, zoom = 1): Draw {
  const rand = mulberry32(seed * 7919 + 13);
  const draw = artworks[art].make(w, h, rand);
  if (zoom === 1) return draw;
  const ox = (rand() - 0.5) * w * (zoom - 1) * 0.7, oy = (rand() - 0.5) * h * (zoom - 1) * 0.7;
  return (g, t) => {
    g.save();
    g.translate(w / 2 - ox, h / 2 - oy);
    g.scale(zoom, zoom);
    g.translate(-w / 2, -h / 2);
    draw(g, t);
    g.restore();
  };
}
