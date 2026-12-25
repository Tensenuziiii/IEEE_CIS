"use client";
import * as React from "react";

export interface Frame {
  /** Size in css pixels. */
  w: number;
  h: number;
  /** Seconds since the stage first ran, and since the last frame. */
  t: number;
  dt: number;
}

/**
 * A 2D canvas that looks after itself: sharp on every screen, resized with its
 * box, and only running while it is on screen and the tab is visible.
 * With `running` false it still redraws once whenever it is resized.
 */
export function useStage(draw: (g: CanvasRenderingContext2D, f: Frame) => void, running = true) {
  const canvas = React.useRef<HTMLCanvasElement>(null);
  const latest = React.useRef(draw);
  React.useLayoutEffect(() => {
    latest.current = draw;
  });

  React.useEffect(() => {
    const el = canvas.current;
    const g = el?.getContext("2d");
    if (!el || !g) return;
    const f: Frame = { w: 0, h: 0, t: 0, dt: 0 };
    let raf = 0;
    let last = 0;
    let seen = false;

    const paint = () => {
      if (!f.w || !f.h) return;
      g.setTransform(el.width / f.w, 0, 0, el.height / f.h, 0, 0);
      latest.current(g, f);
    };
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      f.dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      f.t += f.dt;
      last = now;
      paint();
    };
    const sync = () => {
      const go = running && seen && !document.hidden;
      if (go && !raf) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      } else if (!go && raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    };
    const fit = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      f.w = el.clientWidth;
      f.h = el.clientHeight;
      el.width = Math.round(f.w * dpr);
      el.height = Math.round(f.h * dpr);
      f.dt = 0;
      paint();
    };
    const io = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting;
      sync();
    }, { rootMargin: "60px" });
    const ro = new ResizeObserver(fit);
    io.observe(el);
    ro.observe(el);
    document.addEventListener("visibilitychange", sync);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, [running]);

  return canvas;
}
