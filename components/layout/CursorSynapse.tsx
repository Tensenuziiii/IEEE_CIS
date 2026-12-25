"use client";
import * as React from "react";
import { drawBead } from "@/lib/beads";
import { fade, palette } from "@/lib/palette";

const REACH = 170; // px: how far the cursor can sense something to press
const LINKS = 3;
const REST = 900; // ms without movement before it lets go

/**
 * The cursor behaves like a neuron: threads reach out to the nearest buttons
 * and links, and a signal runs along each one. Mouse only, never in the way
 * (it ignores all input), and off for visitors who prefer less motion.
 */
export function CursorSynapse() {
  const canvas = React.useRef<HTMLCanvasElement>(null);

  React.useEffect(() => {
    const el = canvas.current;
    const g = el?.getContext("2d");
    if (!el || !g) return;
    if (!window.matchMedia("(pointer: fine)").matches || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const mouse = { x: -999, y: -999, at: 0 };
    let targets: DOMRect[] = [];
    let scanned = 0;
    let raf = 0;
    let level = 0;
    const threads = new Map<string, { x: number; y: number; k: number; run: number }>();

    const fit = () => {
      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      el.width = Math.round(window.innerWidth * dpr);
      el.height = Math.round(window.innerHeight * dpr);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const scan = () => {
      const open = document.querySelector("[role=dialog]");
      targets = [...(open ?? document).querySelectorAll("a[href], button:not(:disabled), input")]
        .map((n) => n.getBoundingClientRect())
        .filter((r) => r.width > 0 && r.width < 560 && r.height < 160 && r.bottom > 0 && r.top < window.innerHeight);
    };
    const frame = (now: number) => {
      const busy = now - mouse.at < REST;
      level += ((busy ? 1 : 0) - level) * 0.12;
      g.clearRect(0, 0, window.innerWidth, window.innerHeight);
      if (!busy && level < 0.01) {
        raf = 0;
        threads.clear();
        return;
      }
      raf = requestAnimationFrame(frame);
      if (now - scanned > 220) {
        scanned = now;
        scan();
      }
      const near = targets
        .map((r) => {
          const x = Math.min(r.right, Math.max(r.left, mouse.x)), y = Math.min(r.bottom, Math.max(r.top, mouse.y));
          return { key: `${Math.round(r.left)}:${Math.round(r.top)}:${Math.round(r.width)}`, x, y, d: Math.hypot(x - mouse.x, y - mouse.y) };
        })
        .filter((n) => n.d < REACH && n.d > 6)
        .sort((a, b) => a.d - b.d)
        .slice(0, LINKS);
      const kept = new Set(near.map((n) => n.key));
      for (const n of near) {
        const t = threads.get(n.key) ?? { x: mouse.x, y: mouse.y, k: 0, run: Math.random() };
        t.x += (n.x - t.x) * 0.3;
        t.y += (n.y - t.y) * 0.3;
        t.k += (1 - n.d / REACH - t.k) * 0.16;
        threads.set(n.key, t);
      }
      for (const [key, t] of threads) {
        if (!kept.has(key) && (t.k *= 0.82) < 0.02) {
          threads.delete(key);
          continue;
        }
        const a = Math.min(1, t.k * 1.7) * level;
        const mx = (mouse.x + t.x) / 2 - (t.y - mouse.y) * 0.18, my = (mouse.y + t.y) / 2 + (t.x - mouse.x) * 0.18;
        g.strokeStyle = fade(palette.azure, 0.75 * a);
        g.lineWidth = 1.4;
        g.beginPath();
        g.moveTo(mouse.x, mouse.y);
        g.quadraticCurveTo(mx, my, t.x, t.y);
        g.stroke();
        t.run = (t.run + 0.022) % 1;
        const s = t.run, m = 1 - s;
        g.globalAlpha = a;
        drawBead(g, m * m * mouse.x + 2 * m * s * mx + s * s * t.x, m * m * mouse.y + 2 * m * s * my + s * s * t.y, 3.2, "gold");
        drawBead(g, t.x, t.y, 4, "azure");
        g.globalAlpha = 1;
      }
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      mouse.at = performance.now();
      if (!raf) raf = requestAnimationFrame(frame);
    };
    const leave = () => (mouse.at = 0);
    fit();
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("resize", fit);
    document.documentElement.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("resize", fit);
      document.documentElement.removeEventListener("pointerleave", leave);
    };
  }, []);

  return <canvas ref={canvas} aria-hidden className="pointer-events-none fixed inset-0 z-[75] size-full" />;
}
