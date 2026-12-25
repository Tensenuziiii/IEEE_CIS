"use client";
import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { create } from "zustand";
import { routeCue } from "@/components/three/cues";
import { ease } from "@/lib/motion";
import { useSceneStore } from "@/store/useSceneStore";

/**
 * Page transitions. Pressing a link fades the page out, sends the bead swarm
 * towards the next page's shape and slides that page's name past behind it;
 * the new page then settles in. The 3D canvas itself never reloads.
 *
 * Use <AppLink> instead of next/link for internal links. Anything unusual
 * (new tab, same page, reduced motion, back / forward) behaves normally.
 */
const LEAVE_MS = 230;

const useTransitionStore = create<{ word: string | null; run: number; show: (w: string) => void; hide: () => void }>((set) => ({
  word: null,
  run: 0,
  show: (word) => set((s) => ({ word, run: s.run + 1 })),
  hide: () => set({ word: null }),
}));

function routeWord(path: string) {
  if (path.startsWith("/events")) return "Events";
  if (path.startsWith("/gallery")) return "Gallery";
  if (path.startsWith("/team")) return "Team";
  if (path.startsWith("/my-pass")) return "My Pass";
  return "Home";
}

const root = () => document.documentElement;
let rescue: ReturnType<typeof setTimeout> | undefined;
/** Lets the page (old or new) fade back in from just below its resting place. */
function settle() {
  clearTimeout(rescue);
  useSceneStore.getState().setHeading(null);
  if (root().dataset.page === undefined) return;
  root().dataset.page = "in";
  void root().offsetWidth; // apply the start position before releasing it
  requestAnimationFrame(() => delete root().dataset.page);
}

export function AppLink({ href, onNavigate, ...props }: Omit<React.ComponentProps<typeof Link>, "href"> & { href: string }) {
  const router = useRouter();
  return (
    <Link
      href={href}
      {...props}
      onNavigate={(e) => {
        onNavigate?.(e);
        const to = new URL(href, window.location.href);
        if (to.pathname === window.location.pathname) {
          if (!to.hash) window.scrollTo({ top: 0, behavior: "smooth" });
          return;
        }
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        e.preventDefault();
        if (root().dataset.page !== undefined) return; // one trip at a time
        root().dataset.page = "out";
        useSceneStore.getState().setHeading(routeCue(to.pathname));
        useTransitionStore.getState().show(routeWord(to.pathname));
        setTimeout(() => router.push(to.pathname + to.search + to.hash), LEAVE_MS);
        rescue = setTimeout(settle, 4000); // never leave the page faded if navigation fails
      }}
    />
  );
}

/** Mounted once in the layout: finishes transitions and draws the giant page name behind the swarm. */
export function PageTransition() {
  const pathname = usePathname();
  const { word, run, hide } = useTransitionStore();
  React.useLayoutEffect(() => {
    settle();
    const t = setTimeout(hide, 420);
    return () => clearTimeout(t);
  }, [pathname, hide]);

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-[15] grid place-items-center overflow-hidden">
      <AnimatePresence>
        {word && (
          <motion.span
            key={run}
            className="whitespace-nowrap font-display text-[27vw] font-bold leading-none tracking-[-0.06em] text-cobalt"
            initial={{ opacity: 0, x: "14%" }}
            animate={{ opacity: 0.13, x: "0%", transition: { duration: 0.7, ease: ease.out } }}
            exit={{ opacity: 0, x: "-10%", transition: { duration: 0.6, ease: ease.inOut } }}
          >
            {word}
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  );
}
