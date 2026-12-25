"use client";
import * as React from "react";
import Lenis from "lenis";
import { usePathname } from "next/navigation";
import { useSceneSections } from "@/hooks/useSceneSection";
import { useSceneStore } from "@/store/useSceneStore";
import { useUIStore } from "@/store/useUIStore";

let lenisInstance: Lenis | null = null;
export const getLenis = () => lenisInstance;

/** Scroll to an element or position with the page's own momentum. */
export function glideTo(target: string | number | HTMLElement, offset = 0) {
  if (lenisInstance) lenisInstance.scrollTo(target, { offset, duration: 1.4 });
  else if (typeof target === "string") document.querySelector(target)?.scrollIntoView();
}

/**
 * Inertial Scrolling (06): global Lenis momentum scrolling, synced into
 * useSceneStore so scrolling drives the 3D swarm. Also tracks the route,
 * which sections are on screen, and pauses scrolling behind the drawer.
 */
export function SmoothScroll() {
  const pathname = usePathname();
  const drawerOpen = useUIStore((s) => s.drawerEvent !== null);
  useSceneSections(pathname);

  React.useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const lenis = new Lenis({ lerp: reduce ? 1 : 0.08, smoothWheel: !reduce, wheelMultiplier: 0.95 });
    lenisInstance = lenis;
    let last = window.scrollY;
    lenis.on("scroll", (l: Lenis) => {
      const y = l.scroll;
      const moved = Math.min(400, Math.abs(y - last)); // jumps between pages don't count
      last = y;
      useSceneStore.getState().setScroll(Number.isFinite(l.progress) ? l.progress : 0, l.velocity, moved);
    });
    let raf = 0;
    const loop = (t: number) => {
      lenis.raf(t);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      lenis.destroy();
      lenisInstance = null;
    };
  }, []);

  const first = React.useRef(true);
  React.useEffect(() => {
    useSceneStore.getState().setRoute(pathname);
    if (first.current) {
      first.current = false; // keep the browser's own position on reload
      return;
    }
    const hash = window.location.hash;
    const target = hash.length > 1 ? document.getElementById(decodeURIComponent(hash.slice(1))) : null;
    lenisInstance?.resize();
    lenisInstance?.scrollTo(target ?? 0, { immediate: true, force: true });
  }, [pathname]);

  React.useEffect(() => {
    useSceneStore.getState().setFocusMode(drawerOpen);
    if (drawerOpen) lenisInstance?.stop();
    else lenisInstance?.start();
  }, [drawerOpen]);

  return null;
}
