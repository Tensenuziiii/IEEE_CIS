import * as THREE from "three";
import { mulberry32 } from "@/lib/random";
import { CUES, poseFor, type CueId, type ShapeId } from "./cues";
import { SIZE_MAX, brain, curveOrder, globe, gyro, helix, match, network, stars, wave, words, type Cloud } from "./shapes";
import {
  BLOCK, BLOCKS, MAX_ACTIVE, TEX_W, arcFragment, arcVertex, beadFragment, beadVertex,
  shadowFragment, shadowVertex, signalFragment, signalVertex,
} from "./swarmShaders";

export const FOV = 38;
export const CAMERA_Z = 8;

export interface SwarmFrame {
  time: number;
  dt: number;
  /** Drawing buffer height in device pixels, then the canvas size in CSS pixels. */
  bufferHeight: number;
  width: number;
  height: number;
  /** Target weights, summing to 1. */
  cues: readonly (readonly [CueId, number])[];
  pointer: { x: number; y: number; energy: number };
  /** Extra spin, in radians, from scrolling. */
  scrollSpin: number;
  still: boolean;
}

interface Active {
  cue: CueId;
  block: number;
  fast: number;
  slow: number;
}

const blockOf: Record<Exclude<ShapeId, "words">, number> = {
  brain: BLOCK.brain, network: BLOCK.netFrom, wave: BLOCK.wave, helix: BLOCK.helix, gyro: BLOCK.gyro, globe: BLOCK.globe, stars: BLOCK.stars,
};

/** The whole 3D background: one bead cloud that is always in the middle of becoming something. */
export class Swarm {
  readonly group = new THREE.Group();
  readonly count: number;
  private readonly rows: number;
  private readonly posData: Float32Array;
  private readonly colData: Uint8Array;
  private readonly posTex: THREE.DataTexture;
  private readonly colTex: THREE.DataTexture;
  private readonly geometry = new THREE.BufferGeometry();
  private readonly beads: THREE.ShaderMaterial;
  private readonly arcs: THREE.ShaderMaterial;
  private readonly signals: THREE.ShaderMaterial[] = [];
  private readonly shadowMat: THREE.ShaderMaterial;
  private readonly shadow: THREE.Mesh;
  private readonly reference: Uint32Array;
  private readonly active = new Map<string, Active>();
  private wordSlot = 0;
  private word = "";
  private shocks: { x: number; y: number; at: number; power: number }[] = [];
  private readonly tmp = { m: new THREE.Matrix4(), q: new THREE.Quaternion(), qx: new THREE.Quaternion(), qy: new THREE.Quaternion(), qz: new THREE.Quaternion(), p: new THREE.Vector3(), s: new THREE.Vector3() };
  private readonly disposables: { dispose(): void }[] = [];

  constructor(opts: { count: number; brain: ArrayBuffer; land: ArrayBuffer; fontFamily: string }) {
    this.count = opts.count;
    this.fontFamily = opts.fontFamily;
    this.rows = Math.ceil(opts.count / TEX_W);
    const texels = TEX_W * this.rows * BLOCKS;
    this.posData = new Float32Array(texels * 4);
    this.colData = new Uint8Array(texels * 4);

    const rand = mulberry32(20270123);
    const b = brain(opts.count, opts.brain, rand);
    this.write(BLOCK.brain, b);
    this.reference = curveOrder(b.pos);
    const net = network(opts.count, rand);
    // Streaming beads are matched by where their edge starts, so a whole edge flies in together.
    const netOrder = curveOrder(net.from.pos);
    this.write(BLOCK.netFrom, match(net.from, this.reference, netOrder));
    this.write(BLOCK.netTo, match(net.to, this.reference, netOrder));
    const earth = globe(opts.count, opts.land, rand);
    const rest: [number, Cloud][] = [
      [BLOCK.wave, wave(opts.count)],
      [BLOCK.helix, helix(opts.count, rand)],
      [BLOCK.gyro, gyro(opts.count)],
      [BLOCK.globe, earth],
      [BLOCK.stars, stars(opts.count, rand)],
    ];
    for (const [block, cloud] of rest) this.write(block, match(cloud, this.reference));

    this.posTex = new THREE.DataTexture(this.posData, TEX_W, this.rows * BLOCKS, THREE.RGBAFormat, THREE.FloatType);
    this.colTex = new THREE.DataTexture(this.colData, TEX_W, this.rows * BLOCKS, THREE.RGBAFormat, THREE.UnsignedByteType);
    for (const t of [this.posTex, this.colTex]) {
      t.minFilter = t.magFilter = THREE.NearestFilter;
      t.generateMipmaps = false;
      t.needsUpdate = true;
      this.disposables.push(t);
    }

    /* Beads */
    const seeds = new Float32Array(opts.count).map(() => rand());
    const normals = new Float32Array(opts.count * 3);
    for (let i = 0; i < opts.count; i++) for (let k = 0; k < 3; k++) normals[i * 3 + k] = b.normals[i * 4 + k] / 127;
    this.geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(opts.count * 3), 3));
    this.geometry.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));
    this.geometry.setAttribute("aNormal", new THREE.BufferAttribute(normals, 3));
    this.beads = new THREE.ShaderMaterial({
      vertexShader: beadVertex,
      fragmentShader: beadFragment,
      alphaToCoverage: true,
      uniforms: {
        uPos: { value: this.posTex },
        uCol: { value: this.colTex },
        uRows: { value: this.rows },
        uSizeMax: { value: SIZE_MAX },
        uShape: { value: new Int32Array(MAX_ACTIVE) },
        uW: { value: new Float32Array(MAX_ACTIVE) },
        uL: { value: new Float32Array(MAX_ACTIVE) },
        uM: { value: Array.from({ length: MAX_ACTIVE }, () => new THREE.Matrix4()) },
        uLook: { value: Array.from({ length: MAX_ACTIVE }, () => new THREE.Vector4(1, 1, 0, 0)) },
        uTime: { value: 0 },
        uProj: { value: 1000 },
        uAspect: { value: 1.6 },
        uMotion: { value: 1 },
        uPointer: { value: new THREE.Vector3() },
        uShock: { value: Array.from({ length: 3 }, () => new THREE.Vector4()) },
      },
    });
    const points = new THREE.Points(this.geometry, this.beads);
    points.frustumCulled = false;
    this.group.add(points);

    /* Synapses over the brain, routes over the globe */
    const { lines, riders } = this.buildArcs(b, earth, opts.count, rand);
    const arcUniforms = {
      uArcM: { value: [new THREE.Matrix4(), new THREE.Matrix4()] },
      uArcW: { value: new Float32Array(2) },
      uTime: this.beads.uniforms.uTime,
      uProj: this.beads.uniforms.uProj,
    };
    const soft = { transparent: true, depthWrite: false, premultipliedAlpha: true } as const;
    this.arcs = new THREE.ShaderMaterial({ ...soft, vertexShader: arcVertex, fragmentShader: arcFragment, uniforms: arcUniforms });
    const lineMesh = new THREE.LineSegments(lines, this.arcs);
    lineMesh.frustumCulled = false;
    lineMesh.renderOrder = 2;
    this.group.add(lineMesh);
    for (const glow of [1, 0]) {
      const m = new THREE.ShaderMaterial({ ...soft, vertexShader: signalVertex, fragmentShader: signalFragment, uniforms: { ...arcUniforms, uGlow: { value: glow } } });
      const p = new THREE.Points(riders, m);
      p.frustumCulled = false;
      p.renderOrder = 4 - glow;
      this.signals.push(m);
      this.group.add(p);
    }

    /* Ground shadow */
    this.shadowMat = new THREE.ShaderMaterial({ ...soft, vertexShader: shadowVertex, fragmentShader: shadowFragment, uniforms: { uAlpha: { value: 0 } } });
    const plane = new THREE.PlaneGeometry(1, 1);
    this.shadow = new THREE.Mesh(plane, this.shadowMat);
    this.shadow.renderOrder = -1;
    this.group.add(this.shadow);
    this.disposables.push(this.geometry, this.beads, lines, riders, this.arcs, ...this.signals, this.shadowMat, plane);
  }
  private readonly fontFamily: string;

  private write(block: number, c: Cloud) {
    const o = block * this.rows * TEX_W * 4;
    this.posData.set(c.pos, o);
    this.colData.set(c.col, o);
  }

  private buildArcs(b: Cloud, earth: Cloud, count: number, rand: () => number) {
    const list: { a: THREE.Vector3; m: THREE.Vector3; c: THREE.Vector3; owner: number }[] = [];
    const at = (c: Cloud, i: number) => new THREE.Vector3(c.pos[i * 4], c.pos[i * 4 + 1], c.pos[i * 4 + 2]);
    let guard = 0;
    while (list.length < 46 && guard++ < 4000) {
      const i = Math.floor(rand() * count), j = Math.floor(rand() * count);
      if (b.pos[i * 4 + 3] < 0.75 || b.pos[j * 4 + 3] < 0.75) continue; // fold tops only
      const a = at(b, i), c = at(b, j);
      const d = a.distanceTo(c);
      if (d < 0.35 || d > 0.95 || a.y < -0.1 || c.y < -0.1) continue;
      const m = a.clone().add(c).multiplyScalar(0.5);
      m.addScaledVector(m.clone().normalize(), 0.16 + d * 0.42);
      list.push({ a, m, c, owner: 0 });
    }
    const land: number[] = [];
    for (let i = 0; i < count; i++) if (earth.pos[i * 4 + 3] === 1 && earth.pos[i * 4 + 1] > -0.6) land.push(i);
    guard = 0;
    while (list.length < 78 && guard++ < 4000) {
      const a = at(earth, land[Math.floor(rand() * land.length)]), c = at(earth, land[Math.floor(rand() * land.length)]);
      const d = a.distanceTo(c);
      if (d < 0.4 || d > 1.35) continue;
      const m = a.clone().add(c).normalize().multiplyScalar(1 + d * 0.62);
      list.push({ a, m, c, owner: 1 });
    }
    const SEG = 26;
    const lines = new THREE.BufferGeometry();
    const riders = new THREE.BufferGeometry();
    const fill = (g: THREE.BufferGeometry, per: number, t?: (k: number) => number) => {
      const n = list.length * per;
      const A = new Float32Array(n * 3), B = new Float32Array(n * 3), D = new Float32Array(n * 3);
      const ride = new Float32Array(n * 2), owner = new Float32Array(n), T = new Float32Array(n);
      const r2 = mulberry32(99);
      list.forEach((arc, i) => {
        const phase = r2(), speed = 0.1 + r2() * 0.16;
        for (let k = 0; k < per; k++) {
          const v = i * per + k;
          arc.a.toArray(A, v * 3);
          arc.m.toArray(B, v * 3);
          arc.c.toArray(D, v * 3);
          ride[v * 2] = phase;
          ride[v * 2 + 1] = speed;
          owner[v] = arc.owner;
          if (t) T[v] = t(k);
        }
      });
      g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      g.setAttribute("aA", new THREE.BufferAttribute(A, 3));
      g.setAttribute("aB", new THREE.BufferAttribute(B, 3));
      g.setAttribute("aC", new THREE.BufferAttribute(D, 3));
      g.setAttribute("aRide", new THREE.BufferAttribute(ride, 2));
      g.setAttribute("aOwner", new THREE.BufferAttribute(owner, 1));
      if (t) g.setAttribute("aT", new THREE.BufferAttribute(T, 1));
    };
    fill(lines, SEG * 2, (k) => (Math.floor(k / 2) + (k % 2)) / SEG);
    fill(riders, 1);
    return { lines, riders };
  }

  /** Spell something. The old word stays put while the new one forms, so letters visibly rearrange. */
  setWord(text: string) {
    const next = text.trim().slice(0, 16);
    if (!next || next === this.word) return;
    this.word = next;
    this.wordSlot = 1 - this.wordSlot;
    const block = this.wordSlot === 0 ? BLOCK.wordsA : BLOCK.wordsB;
    this.write(block, match(words(this.count, next, this.fontFamily, mulberry32(next.length * 7919 + next.charCodeAt(0))), this.reference));
    this.posTex.needsUpdate = true;
    this.colTex.needsUpdate = true;
    for (const [key, a] of this.active) if (a.block === block) this.active.delete(key); // slot was reused
  }

  shock(x: number, y: number, at: number, power = 1) {
    this.shocks.push({ x, y, at, power });
    if (this.shocks.length > 3) this.shocks.shift();
  }

  /** Draw fewer beads on slower machines; any prefix still covers every shape evenly. */
  setShare(share: number) {
    this.geometry.setDrawRange(0, Math.round(this.count * share));
    this.beadGrow = Math.sqrt(1 / share);
  }
  private beadGrow = 1;

  /** Skip the morph (first frame, reduced motion). */
  snap(cues: SwarmFrame["cues"]) {
    this.active.clear();
    for (const [cue, w] of cues) this.slot(cue, w);
  }
  private slot(cue: CueId, w: number) {
    const shape = CUES[cue].shape;
    const block = shape === "words" ? (this.wordSlot === 0 ? BLOCK.wordsA : BLOCK.wordsB) : blockOf[shape];
    const key = `${cue}:${block}`;
    let a = this.active.get(key);
    if (!a) this.active.set(key, (a = { cue, block, fast: w, slow: w }));
    return key;
  }

  update(f: SwarmFrame) {
    const u = this.beads.uniforms;
    /* 1. Ease weights towards their targets. */
    const target = new Map<string, number>();
    for (const [cue, w] of f.cues) {
      if (w <= 0.001) continue;
      const shape = CUES[cue].shape;
      const block = shape === "words" ? (this.wordSlot === 0 ? BLOCK.wordsA : BLOCK.wordsB) : blockOf[shape];
      const key = `${cue}:${block}`;
      if (!this.active.has(key)) this.active.set(key, { cue, block, fast: 0, slow: 0 });
      target.set(key, w);
    }
    const kf = f.still ? 1 : 1 - Math.exp(-f.dt * 5.2);
    const ks = f.still ? 1 : 1 - Math.exp(-f.dt * 2.3);
    let tf = 0, ts = 0;
    for (const [key, a] of this.active) {
      const t = target.get(key) ?? 0;
      a.fast += (t - a.fast) * kf;
      a.slow += (t - a.slow) * ks;
      if (t === 0 && a.fast < 0.0015 && a.slow < 0.0015) this.active.delete(key);
    }
    const top = [...this.active.values()].sort((p, q) => q.fast + q.slow - p.fast - p.slow).slice(0, MAX_ACTIVE);
    for (const a of top) { tf += a.fast; ts += a.slow; }

    /* 2. Resolve poses into matrices. */
    const worldH = 2 * CAMERA_Z * Math.tan((FOV * Math.PI) / 360);
    const aspect = f.width / f.height;
    const worldW = worldH * aspect;
    const { m, q, qx, qy, qz, p, s } = this.tmp;
    const arcW = this.arcs.uniforms.uArcW.value as Float32Array;
    const arcM = this.arcs.uniforms.uArcM.value as THREE.Matrix4[];
    const arcBest = [0, 0];
    arcW.fill(0);
    let sx = 0, sy = 0, sw = 0, ss = 0;
    for (let i = 0; i < MAX_ACTIVE; i++) {
      const a = top[i];
      u.uW.value[i] = a ? a.fast / (tf || 1) : 0;
      u.uL.value[i] = a ? a.slow / (ts || 1) : 0;
      if (!a) continue;
      const c = poseFor(a.cue, f.width, f.height);
      const scale = c.fit === "w" ? (c.size * worldW) / 2 : (c.size * Math.min(worldH, worldW * 1.15)) / 2;
      const rock = (c.sway ?? 0) * (f.still ? 0 : Math.sin(f.time * 0.42) * 0.16);
      const lean = c.spin ? 0.16 : 0.26;
      qx.setFromAxisAngle(X, (c.rx ?? 0) - f.pointer.y * lean * 0.7);
      qy.setFromAxisAngle(Y, (c.ry ?? 0) + rock + f.pointer.x * lean + (c.spin ?? 0) * (f.time * 0.12 + f.scrollSpin));
      qz.setFromAxisAngle(Z, c.rz ?? 0);
      q.copy(qz).multiply(qx).multiply(qy);
      p.set((c.x * worldW) / 2, (c.y * worldH) / 2, 0);
      m.compose(p, q, s.setScalar(scale));
      (u.uM.value as THREE.Matrix4[])[i].copy(m);
      (u.uShape.value as Int32Array)[i] = a.block;
      (u.uLook.value as THREE.Vector4[])[i].set((c.bead ?? 1) * this.beadGrow, c.fade ?? 1, c.fog ?? 0, c.lift ?? 0);
      const w = u.uL.value[i] as number;
      const owner = a.block === BLOCK.brain ? 0 : a.block === BLOCK.globe ? 1 : -1;
      if (owner >= 0 && c.arcs) {
        const solid = Math.min(w, u.uW.value[i] as number);
        arcW[owner] += c.arcs * smooth(0.72, 0.99, solid);
        if (solid > arcBest[owner]) { arcBest[owner] = solid; arcM[owner].copy(m); }
      }
      if (c.shadow) { sx += p.x * w; sy += (p.y - scale * 1.02) * w; ss += scale * w; sw += c.shadow * w * w; }
    }
    if (sw > 0.01) {
      this.shadow.visible = true;
      this.shadow.position.set(sx, sy, -0.6);
      this.shadow.scale.set(ss * 2.3, ss * 0.34, 1);
      this.shadowMat.uniforms.uAlpha.value = 0.3 * sw;
    } else this.shadow.visible = false;

    /* 3. The rest. */
    u.uTime.value = f.time;
    u.uProj.value = f.bufferHeight / (2 * Math.tan((FOV * Math.PI) / 360));
    u.uAspect.value = aspect;
    u.uMotion.value = f.still ? 0 : 1;
    (u.uPointer.value as THREE.Vector3).set(f.pointer.x, f.pointer.y, f.still ? 0 : f.pointer.energy);
    const shocks = u.uShock.value as THREE.Vector4[];
    for (let k = 0; k < 3; k++) {
      const h = this.shocks[k];
      const age = h ? f.time - h.at : 99;
      if (h && age >= 0 && age < 3 && !f.still) shocks[k].set(h.x, h.y, age, h.power);
      else shocks[k].set(0, 0, 0, 0);
    }
  }

  dispose() {
    this.disposables.forEach((d) => d.dispose());
  }
}

const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
