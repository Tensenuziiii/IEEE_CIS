import { mix, palette, type Tone } from "./palette";

/**
 * Glossy beads for 2D canvases, matching the 3D swarm. Each colour is painted
 * once and then stamped, which is far cheaper than a gradient per bead.
 */
const SIZE = 96;
const stamps = new Map<Tone, HTMLCanvasElement>();

function stamp(tone: Tone) {
  let c = stamps.get(tone);
  if (c) return c;
  c = document.createElement("canvas");
  c.width = c.height = SIZE;
  const g = c.getContext("2d")!;
  const base = palette[tone];
  const r = SIZE / 2;
  const body = g.createRadialGradient(r * 0.72, r * 0.62, r * 0.08, r, r, r);
  body.addColorStop(0, mix(base, palette.white, 0.42));
  body.addColorStop(0.42, base);
  body.addColorStop(1, mix(base, palette.ink, 0.5));
  g.fillStyle = body;
  g.beginPath();
  g.arc(r, r, r - 1, 0, Math.PI * 2);
  g.fill();
  const shine = g.createRadialGradient(r * 0.68, r * 0.56, 0, r * 0.68, r * 0.56, r * 0.36);
  shine.addColorStop(0, "rgb(255 255 255 / 0.95)");
  shine.addColorStop(0.35, "rgb(255 255 255 / 0.55)");
  shine.addColorStop(1, "rgb(255 255 255 / 0)");
  g.fillStyle = shine;
  g.fill();
  stamps.set(tone, c);
  return c;
}

export function drawBead(g: CanvasRenderingContext2D, x: number, y: number, r: number, tone: Tone) {
  g.drawImage(stamp(tone), x - r, y - r, r * 2, r * 2);
}
