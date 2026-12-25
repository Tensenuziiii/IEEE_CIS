/**
 * Bakes real coastlines into public/models/land.bin for the bead globe.
 * Run:  node scripts/build-land.mjs
 *
 * Source: world-atlas 110m land (Natural Earth, public domain). Output is a
 * 360 × 180 one-bit mask (1° cells, row 0 = 90°N, column 0 = 180°W): 8,100 bytes.
 */
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const { feature } = require("topojson-client");
const world = require("world-atlas/land-110m.json");
const OUT = new URL("../public/models/land.bin", import.meta.url);

// Each polygon is an outer ring plus any lakes. Rings that jump across the date
// line are unwrapped vertex by vertex so the scanline below never sees the jump.
const unwrap = (ring) => {
  let shift = 0;
  return ring.map(([x, y], i) => {
    if (i > 0) {
      const d = x - ring[i - 1][0];
      if (d > 180) shift -= 360;
      else if (d < -180) shift += 360;
    }
    return [x + shift, y];
  });
};
const polygons = [];
for (const f of feature(world, world.objects.land).features) {
  const polys = f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
  for (const poly of polys) polygons.push(poly.map(unwrap));
}

const W = 360, H = 180;
const bits = Buffer.alloc((W * H) / 8);
for (let row = 0; row < H; row++) {
  const lat = 89.5 - row;
  for (const poly of polygons) {
    // Scanline: every longitude where this latitude crosses the polygon's coastline.
    const xs = [];
    for (const ring of poly) {
      for (let i = 0; i < ring.length - 1; i++) {
        const [x1, y1] = ring[i], [x2, y2] = ring[i + 1];
        if ((y1 > lat) !== (y2 > lat)) xs.push(x1 + ((lat - y1) / (y2 - y1)) * (x2 - x1));
      }
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      for (let lon = Math.ceil(xs[k] - 0.5) + 0.5; lon < xs[k + 1]; lon++) {
        const i = row * W + ((((Math.floor(lon + 180)) % W) + W) % W);
        bits[i >> 3] |= 1 << (i & 7);
      }
    }
  }
}
let land = 0;
for (let i = 0; i < W * H; i++) land += (bits[i >> 3] >> (i & 7)) & 1;
mkdirSync(new URL(".", OUT), { recursive: true });
writeFileSync(OUT, bits);
console.log(`land cells ${land} of ${W * H}, ${bits.length} bytes`);
