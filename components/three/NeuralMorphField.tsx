"use client";
import * as React from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { selectCues, useSceneStore } from "@/store/useSceneStore";
import { Swarm, type SwarmFrame } from "./swarm";

interface Models {
  brain: ArrayBuffer;
  land: ArrayBuffer;
}

async function load(url: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return res.arrayBuffer();
}

/**
 * Hosts the bead swarm inside the persistent canvas: loads the two baked
 * models, feeds pointer / scroll / section state in every frame, and lets the
 * swarm do the rest.
 */
export function NeuralMorphField({ count, share, still }: { count: number; share: number; still: boolean }) {
  const { gl, size, invalidate } = useThree();
  const [models, setModels] = React.useState<Models | null>(null);
  const [swarm, setSwarm] = React.useState<Swarm | null>(null);
  const pointer = React.useRef({ x: 0, y: 0, tx: 0, ty: 0, energy: 0, push: 0 });
  const time = React.useRef(0);

  React.useEffect(() => {
    let alive = true;
    Promise.all([load("/models/brain.bin"), load("/models/land.bin"), document.fonts?.ready])
      .then(([brain, land]) => alive && setModels({ brain, land }))
      .catch((e) => console.warn("3D background unavailable:", e));
    return () => {
      alive = false;
    };
  }, []);

  React.useEffect(() => {
    if (!models) return;
    const family = getComputedStyle(document.documentElement).getPropertyValue("--font-space-grotesk") || "sans-serif";
    const s = new Swarm({ count, ...models, fontFamily: `${family}, system-ui, sans-serif` });
    s.setWord(useSceneStore.getState().word);
    s.snap(still ? selectCues(useSceneStore.getState()) : [["calm", 1]]); // beads fly in from the starfield
    setSwarm(s);
    return () => {
      setSwarm(null);
      s.dispose();
    };
  }, [models, count, still]);

  React.useEffect(() => swarm?.setShare(share), [swarm, share]);

  /* The canvas ignores the pointer, so listen on the window. */
  React.useEffect(() => {
    const p = pointer.current;
    const move = (e: PointerEvent) => {
      const x = (e.clientX / window.innerWidth) * 2 - 1;
      const y = 1 - (e.clientY / window.innerHeight) * 2;
      p.push = Math.min(1, p.push + Math.hypot(x - p.tx, y - p.ty) * 3);
      p.tx = x;
      p.ty = y;
    };
    const click = (e: MouseEvent) => {
      if (still || (e.clientX === 0 && e.clientY === 0)) return; // keyboard "clicks" have no position
      const onControl = (e.target as Element | null)?.closest?.("a, button, input, select, textarea, label, [role=dialog]");
      swarm?.shock((e.clientX / window.innerWidth) * 2 - 1, 1 - (e.clientY / window.innerHeight) * 2, time.current, onControl ? 0.45 : 1);
    };
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("click", click);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("click", click);
    };
  }, [swarm, still]);

  /* Spell new words as they are typed; in reduced motion also redraw on demand. */
  React.useEffect(() => {
    if (!swarm) return;
    let word = useSceneStore.getState().word;
    invalidate();
    return useSceneStore.subscribe((s) => {
      if (s.word !== word) {
        word = s.word;
        swarm.setWord(word);
      }
      if (still) invalidate();
    });
  }, [swarm, still, invalidate]);

  useFrame((_, raw) => {
    if (!swarm) return;
    const dt = Math.min(raw, 1 / 20);
    const s = useSceneStore.getState();
    const p = pointer.current;
    const k = 1 - Math.exp(-dt * 9);
    p.x += (p.tx - p.x) * k;
    p.y += (p.ty - p.y) * k;
    p.push *= Math.exp(-dt * 1.4);
    p.energy += (Math.min(1, p.push) - p.energy) * k;
    if (!still) time.current += dt;
    const frame: SwarmFrame = {
      time: still ? 4 : time.current,
      dt,
      bufferHeight: gl.domElement.height,
      width: size.width,
      height: Math.max(1, size.height),
      cues: selectCues(s),
      pointer: still ? { x: 0, y: 0, energy: 0 } : p,
      scrollSpin: still ? 0 : s.travelled * 0.0011,
      still,
    };
    swarm.update(frame);
  });

  return swarm ? <primitive object={swarm.group} /> : null;
}
