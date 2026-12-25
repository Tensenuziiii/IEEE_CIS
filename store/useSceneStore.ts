import { create } from "zustand";
import type { CueId } from "@/components/three/cues";

export type CueWeights = readonly (readonly [CueId, number])[];

interface SceneStore {
  /** Page scroll progress 0 → 1 and velocity, driven by Lenis. */
  progress: number;
  velocity: number;
  /** Total distance scrolled in px, in either direction: turns the shapes as you explore. */
  travelled: number;
  route: string;
  /** Which section cues are on screen right now, and how much of each (sums to 1). */
  cues: CueWeights;
  /** Set while a page transition is running, so the swarm leaves before the page does. */
  heading: CueId | null;
  /** True while the registration drawer or a QR modal is open: the swarm goes quiet. */
  focusMode: boolean;
  /** What the "words" shape spells. */
  word: string;
  setScroll: (progress: number, velocity: number, moved: number) => void;
  setRoute: (route: string) => void;
  setCues: (cues: CueWeights) => void;
  setHeading: (cue: CueId | null) => void;
  setFocusMode: (v: boolean) => void;
  setWord: (word: string) => void;
}

export const useSceneStore = create<SceneStore>((set) => ({
  progress: 0,
  velocity: 0,
  travelled: 0,
  route: "/",
  cues: [["hero", 1]],
  heading: null,
  focusMode: false,
  word: "CIS",
  setScroll: (progress, velocity, moved) => set((s) => ({ progress, velocity, travelled: s.travelled + moved })),
  setRoute: (route) => set({ route }),
  setCues: (cues) => set({ cues }),
  setHeading: (heading) => set({ heading }),
  setFocusMode: (focusMode) => set({ focusMode }),
  setWord: (word) => set({ word }),
}));

const QUIET: CueWeights = [["calm", 1]];

/** What the swarm should be heading for on this frame. */
export function selectCues(s: Pick<SceneStore, "cues" | "heading" | "focusMode">): CueWeights {
  if (s.focusMode) return QUIET;
  if (s.heading) return [[s.heading, 1]];
  return s.cues;
}
