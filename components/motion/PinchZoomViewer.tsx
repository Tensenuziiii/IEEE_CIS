"use client";
import * as React from "react";
import { animate, motion, useMotionValue } from "motion/react";
import { Minus, Plus, RotateCcw } from "lucide-react";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { springs } from "@/lib/motion";
import { cn } from "@/lib/utils";

const MIN = 1;
const MAX = 3;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/**
 * Pinch Zoom (19): multi-touch pinch, Ctrl/trackpad wheel zoom, drag-to-pan
 * when zoomed, double-tap/double-click toggle, +/- controls. Clamped 1x–3x.
 * When at 1x, a single-finger drag is handed to `onPanAtRest` so a parent can
 * run its own gesture (e.g. swipe-down to dismiss a lightbox).
 */
export function PinchZoomViewer({
  children, className, onPanAtRest, onZoomChange, controls = true, label = "Zoomable content",
}: {
  children: React.ReactNode;
  className?: string;
  onPanAtRest?: (e: React.PointerEvent) => void;
  onZoomChange?: (scale: number) => void;
  controls?: boolean;
  label?: string;
}) {
  const reduce = useReducedMotion();
  const ref = React.useRef<HTMLDivElement>(null);
  const scale = useMotionValue(1);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const [zoom, setZoom] = React.useState(1);
  const pointers = React.useRef(new Map<number, { x: number; y: number }>());
  const pinch = React.useRef<{ dist: number; scale: number } | null>(null);
  const lastTap = React.useRef(0);

  const bound = React.useCallback(
    (s: number) => {
      const el = ref.current;
      if (!el) return { bx: 0, by: 0 };
      return { bx: ((s - 1) * el.clientWidth) / 2, by: ((s - 1) * el.clientHeight) / 2 };
    },
    [],
  );

  const setScale = React.useCallback(
    (next: number, smooth = true) => {
      const s = clamp(next, MIN, MAX);
      const { bx, by } = bound(s);
      const opts = smooth && !reduce ? springs.snappy : { duration: 0 };
      animate(scale, s, opts);
      animate(x, clamp(x.get(), -bx, bx), opts);
      animate(y, clamp(y.get(), -by, by), opts);
      setZoom(s);
      onZoomChange?.(s);
    },
    [bound, onZoomChange, reduce, scale, x, y],
  );

  // Wheel needs a non-passive listener to block page zoom on ctrl+wheel / trackpad pinch.
  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey && scale.get() === 1) return;
      e.preventDefault();
      const factor = e.ctrlKey || e.metaKey ? Math.exp(-e.deltaY * 0.01) : Math.exp(-e.deltaY * 0.002);
      setScale(scale.get() * factor, false);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [scale, setScale]);

  const dist = () => {
    const [a, b] = [...pointers.current.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };

  const onPointerDown = (e: React.PointerEvent) => {
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      pinch.current = { dist: dist(), scale: scale.get() };
    } else if (pointers.current.size === 1) {
      const now = Date.now();
      if (now - lastTap.current < 280) {
        setScale(scale.get() > 1 ? 1 : 2);
        lastTap.current = 0;
        return;
      }
      lastTap.current = now;
      if (scale.get() === 1 && onPanAtRest) {
        pointers.current.delete(e.pointerId);
        onPanAtRest(e);
        return;
      }
    }
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2 && pinch.current) {
      const s = clamp((pinch.current.scale * dist()) / pinch.current.dist, MIN, MAX);
      scale.set(s);
      setZoom(s);
      onZoomChange?.(s);
    } else if (pointers.current.size === 1 && scale.get() > 1) {
      const { bx, by } = bound(scale.get());
      x.set(clamp(x.get() + e.clientX - prev.x, -bx, bx));
      y.set(clamp(y.get() + e.clientY - prev.y, -by, by));
    }
  };

  const onPointerUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
    if (scale.get() < 1.02) setScale(1);
  };

  return (
    <div className={cn("relative", className)}>
      <div
        ref={ref}
        data-lenis-prevent
        aria-label={label}
        role="img"
        className="relative h-full w-full touch-none overflow-hidden"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        style={{ cursor: zoom > 1 ? "grab" : "zoom-in" }}
      >
        <motion.div className="h-full w-full origin-center will-change-transform" style={{ scale, x, y }}>
          {children}
        </motion.div>
      </div>
      {controls && (
        <div className="glass-strong absolute bottom-3 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1 rounded-full p-1">
          <button type="button" aria-label="Zoom out" onClick={() => setScale(zoom - 0.5)} disabled={zoom <= MIN} className="grid size-8 place-items-center rounded-full text-ink hover:bg-cobalt-50 disabled:opacity-40">
            <Minus className="size-4" />
          </button>
          <span className="w-12 text-center font-mono text-xs font-semibold text-ink-soft" aria-live="polite">
            {zoom.toFixed(1)}x
          </span>
          <button type="button" aria-label="Zoom in" onClick={() => setScale(zoom + 0.5)} disabled={zoom >= MAX} className="grid size-8 place-items-center rounded-full text-ink hover:bg-cobalt-50 disabled:opacity-40">
            <Plus className="size-4" />
          </button>
          <button type="button" aria-label="Reset zoom" onClick={() => setScale(1)} className="grid size-8 place-items-center rounded-full text-ink hover:bg-cobalt-50">
            <RotateCcw className="size-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
