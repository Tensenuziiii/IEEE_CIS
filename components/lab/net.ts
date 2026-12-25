/**
 * A small neural network, written out in full so you can read it:
 *
 *   x, y  →  64 waves  →  48 neurons  →  48 neurons  →  one answer (0…1)
 *
 * It looks at a point on the board and says which colour belongs there.
 * Training is ordinary backpropagation with the Adam optimiser.
 * Runs inside learner.worker.ts, off the main thread.
 */
export const WAVES = 64;
export const HIDDEN = 48;

type Layer = { w: Float32Array; b: Float32Array; gw: Float32Array; gb: Float32Array; m: Float32Array; v: Float32Array; mb: Float32Array; vb: Float32Array; nin: number; nout: number };

const gauss = (rand: () => number) => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());

export class Net {
  private readonly freq = new Float32Array(WAVES); // WAVES / 2 directions × (fx, fy)
  private readonly layers: Layer[];
  private step = 0;

  constructor(private readonly rand: () => number, spread = 5) {
    // Random waves let a tiny network draw sharp edges instead of blobs.
    for (let i = 0; i < WAVES; i++) this.freq[i] = gauss(rand) * spread;
    this.layers = [this.layer(WAVES, HIDDEN), this.layer(HIDDEN, HIDDEN), this.layer(HIDDEN, 1)];
  }

  /** How many numbers training can change. */
  get size() {
    return this.layers.reduce((n, l) => n + l.w.length + l.b.length, 0);
  }

  private layer(nin: number, nout: number): Layer {
    const f = (n: number) => new Float32Array(n);
    const w = f(nin * nout).map(() => gauss(this.rand) * Math.sqrt(1 / nin));
    return { w, b: f(nout), gw: f(nin * nout), gb: f(nout), m: f(nin * nout), v: f(nin * nout), mb: f(nout), vb: f(nout), nin, nout };
  }

  /** Turns points into wave features. Worth caching when the same points are asked about often. */
  waves(xy: Float32Array) {
    const n = xy.length / 2, half = WAVES / 2;
    const out = new Float32Array(n * WAVES);
    for (let s = 0; s < n; s++) {
      for (let i = 0; i < half; i++) {
        const a = xy[s * 2] * this.freq[i * 2] + xy[s * 2 + 1] * this.freq[i * 2 + 1];
        out[s * WAVES + i] = Math.sin(a);
        out[s * WAVES + half + i] = Math.cos(a);
      }
    }
    return out;
  }

  /** Forward pass. Returns every layer's output, so callers can peek at the neurons. */
  run(features: Float32Array, n: number) {
    const outs: Float32Array[] = [features];
    this.layers.forEach((l, k) => {
      const x = outs[k], y = new Float32Array(n * l.nout);
      const last = k === this.layers.length - 1;
      for (let s = 0; s < n; s++) {
        const xi = s * l.nin;
        for (let j = 0; j < l.nout; j++) {
          let sum = l.b[j];
          const wj = j * l.nin;
          for (let i = 0; i < l.nin; i++) sum += l.w[wj + i] * x[xi + i];
          y[s * l.nout + j] = last ? 1 / (1 + Math.exp(-sum)) : Math.tanh(sum);
        }
      }
      outs.push(y);
    });
    return outs;
  }

  /** One round of learning on a batch. Returns the share of points it got wrong. */
  train(features: Float32Array, target: Float32Array, n: number, rate: number) {
    const outs = this.run(features, n);
    const guess = outs[3];
    let wrong = 0;
    let delta = new Float32Array(n); // slope of the error at the output
    for (let s = 0; s < n; s++) {
      delta[s] = (guess[s] - target[s]) / n;
      if (guess[s] > 0.5 !== target[s] > 0.5) wrong++;
    }
    for (let k = this.layers.length - 1; k >= 0; k--) {
      const l = this.layers[k], x = outs[k];
      l.gw.fill(0);
      l.gb.fill(0);
      const back = k > 0 ? new Float32Array(n * l.nin) : null;
      for (let s = 0; s < n; s++) {
        const xi = s * l.nin;
        for (let j = 0; j < l.nout; j++) {
          const d = delta[s * l.nout + j];
          if (d === 0) continue;
          const wj = j * l.nin;
          l.gb[j] += d;
          for (let i = 0; i < l.nin; i++) l.gw[wj + i] += d * x[xi + i];
          if (back) for (let i = 0; i < l.nin; i++) back[xi + i] += d * l.w[wj + i];
        }
      }
      if (back) {
        for (let i = 0; i < back.length; i++) back[i] *= 1 - x[i] * x[i]; // through tanh
        delta = back;
      }
    }
    this.adam(rate);
    return wrong / n;
  }

  private adam(rate: number) {
    const t = ++this.step;
    const b1 = 0.9, b2 = 0.995;
    const lr = (rate * Math.sqrt(1 - b2 ** t)) / (1 - b1 ** t);
    const nudge = (p: Float32Array, g: Float32Array, m: Float32Array, v: Float32Array) => {
      for (let i = 0; i < p.length; i++) {
        m[i] = b1 * m[i] + (1 - b1) * g[i];
        v[i] = b2 * v[i] + (1 - b2) * g[i] * g[i];
        p[i] -= (lr * m[i]) / (Math.sqrt(v[i]) + 1e-8);
      }
    };
    for (const l of this.layers) {
      nudge(l.w, l.gw, l.m, l.v);
      nudge(l.b, l.gb, l.mb, l.vb);
    }
  }
}
