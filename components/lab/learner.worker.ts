import { Net, HIDDEN } from "./net";
import { FIELD, MASK, PEEK, PEEKS, samplePoint, type Dot, type FromLearner, type Lesson, type ToLearner } from "./lessons";

/** Trains the network in the background and posts a picture of what it currently believes. */
const BATCH = 256;
const ROUNDS = 1500; // plenty; after this it rests until something changes
const post = postMessage as (m: FromLearner, t: Transferable[]) => void;

const grid = new Float32Array(FIELD * FIELD * 2);
for (let r = 0; r < FIELD; r++) {
  for (let c = 0; c < FIELD; c++) {
    grid[(r * FIELD + c) * 2] = ((c + 0.5) / FIELD) * 2 - 1;
    grid[(r * FIELD + c) * 2 + 1] = 1 - ((r + 0.5) / FIELD) * 2;
  }
}

let net = new Net(Math.random);
let gridWaves = net.waves(grid);
let lesson: Lesson = "CIS";
let ink: number[] = []; // mask pixels inside the letters
let paper: number[] = [];
let dots: Dot[] = [];
let round = 0;
let since = 0; // rounds since the lesson or the dots last changed
let wrong = 0.5;
let on = false;
let timer: ReturnType<typeof setTimeout> | undefined;

function batch() {
  const xy = new Float32Array(BATCH * 2), want = new Float32Array(BATCH);
  const own = dots.length ? Math.min(BATCH / 2, 24 + dots.length * 8) : 0;
  for (let i = 0; i < BATCH; i++) {
    if (i < own) {
      // The visitor's own dots, slightly smudged so each one is a spot, not a pinprick.
      const d = dots[Math.floor(Math.random() * dots.length)];
      const r = Math.sqrt(Math.random()) * 0.09, a = Math.random() * Math.PI * 2;
      xy[i * 2] = d.x + Math.cos(a) * r;
      xy[i * 2 + 1] = d.y + Math.sin(a) * r;
      want[i] = d.blue ? 1 : 0;
      continue;
    }
    if (lesson === "CIS") {
      const blue = Math.random() < 0.5;
      const from = blue ? ink : paper;
      const p = from[Math.floor(Math.random() * from.length)] ?? 0;
      xy[i * 2] = (((p % MASK) + Math.random()) / MASK) * 2 - 1;
      xy[i * 2 + 1] = 1 - ((Math.floor(p / MASK) + Math.random()) / MASK) * 2;
      want[i] = blue ? 1 : 0;
    } else want[i] = samplePoint(lesson, Math.random, xy, i * 2);
    // Leave the visitor's spots alone, so the two never argue.
    for (const d of dots) if (Math.hypot(d.x - xy[i * 2], d.y - xy[i * 2 + 1]) < 0.11) want[i] = d.blue ? 1 : 0;
  }
  return { xy, want };
}

function show() {
  const [, , second, answer] = net.run(gridWaves, FIELD * FIELD);
  const field = new Uint8Array(FIELD * FIELD).map((_, i) => answer[i] * 255);
  const neurons = new Uint8Array(PEEKS * PEEK * PEEK);
  const step = FIELD / PEEK;
  for (let k = 0; k < PEEKS; k++)
    for (let r = 0; r < PEEK; r++)
      for (let c = 0; c < PEEK; c++)
        neurons[(k * PEEK + r) * PEEK + c] = (second[(r * step * FIELD + c * step) * HIDDEN + k * 2] * 0.5 + 0.5) * 255;
  post({ field, neurons, round, wrong, size: net.size, done: since >= ROUNDS }, [field.buffer, neurons.buffer]);
}

function work() {
  timer = undefined;
  if (!on || (lesson === "CIS" && ink.length === 0)) return;
  const start = performance.now();
  while (performance.now() - start < 26 && since < ROUNDS) {
    const { xy, want } = batch();
    const w = net.train(net.waves(xy), want, BATCH, since < 900 ? 0.006 : 0.002);
    wrong += (w - wrong) * 0.06;
    round++;
    since++;
  }
  show();
  if (since < ROUNDS) timer = setTimeout(work, 14); // a short rest keeps laptops cool
}
const wake = () => (timer ??= setTimeout(work, 0));

onmessage = ({ data }: MessageEvent<ToLearner>) => {
  if (data.type === "lesson") {
    lesson = data.lesson;
    if (data.mask) {
      ink = [];
      paper = [];
      data.mask.forEach((v, i) => (v > 127 ? ink : paper).push(i));
    }
    since = 0;
  } else if (data.type === "dots") {
    dots = data.dots;
    since = Math.min(since, 600);
  } else if (data.type === "restart") {
    net = new Net(Math.random);
    gridWaves = net.waves(grid);
    round = since = 0;
    wrong = 0.5;
  } else on = data.on;
  if (on) wake();
};
