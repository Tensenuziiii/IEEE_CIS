"use client";
import * as React from "react";
import { isCue, routeCue, type CueId } from "@/components/three/cues";
import { useSceneStore } from "@/store/useSceneStore";

const ease = (t: number) => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

/**
 * Reads every `data-cue` section on the page and works out how much of each
 * one the visitor is looking at. Crossing from one section to the next blends
 * the two, so the 3D swarm is scrubbed by the scroll position itself.
 */
export function sampleCues(route: string) {
  const vh = window.innerHeight;
  const line = vh * 0.55;
  const list = [...document.querySelectorAll<HTMLElement>("[data-cue]")]
    .filter((el) => isCue(el.dataset.cue))
    .map((el) => {
      const r = el.getBoundingClientRect();
      return { cue: el.dataset.cue as CueId, top: r.top, bottom: r.bottom };
    })
    .sort((a, b) => a.top - b.top);
  if (list.length === 0) return [[routeCue(route), 1]] as const;

  const out: [CueId, number][] = [];
  let rest = 1;
  list.forEach((s, i) => {
    const next = list[i + 1];
    if (!next) return void out.push([s.cue, rest]);
    const edge = (s.bottom + next.top) / 2;
    const span = Math.min(vh * 0.85, (s.bottom - s.top) * 0.9, (next.bottom - next.top) * 0.9);
    const passed = ease((line - edge) / Math.max(span, 1) + 0.5);
    out.push([s.cue, rest * (1 - passed)]);
    rest *= passed;
  });
  return out.filter(([, w]) => w > 0.002);
}

/** Keeps the scene store's cues in step with scrolling, resizing and content changes. */
export function useSceneSections(route: string) {
  React.useEffect(() => {
    let queued = 0;
    const read = () => {
      queued = 0;
      useSceneStore.getState().setCues(sampleCues(route));
    };
    const queue = () => {
      if (!queued) queued = requestAnimationFrame(read);
    };
    queue();
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    const ro = new ResizeObserver(queue);
    ro.observe(document.body);
    return () => {
      cancelAnimationFrame(queued);
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
      ro.disconnect();
    };
  }, [route]);
}
