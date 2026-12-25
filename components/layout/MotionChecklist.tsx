"use client";
import * as React from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, ListChecks, X } from "lucide-react";
import { menuItem, menuList, springs } from "@/lib/motion";
import { AppLink } from "./PageTransition";
import { cn } from "@/lib/utils";

const ITEMS: { n: string; name: string; where: string; href: string }[] = [
  { n: "06", name: "Inertial scrolling", where: "Scroll any page; the bead swarm turns with you", href: "/" },
  { n: "07", name: "Expanding search", where: "Search pill on Events and Team", href: "/events" },
  { n: "09", name: "Menu reversal", where: "The menu on a phone or a narrow window", href: "/" },
  { n: "15", name: "Edge resistance", where: "Throw the recap posters past the last one", href: "/#recaps" },
  { n: "11", name: "Delayed settle", where: "Home strip, sign-up form, pass details", href: "/" },
  { n: "01", name: "Card lift", where: "Hover any event card", href: "/events" },
  { n: "02", name: "Elastic toggle", where: "Upcoming/Recent tabs, team divisions", href: "/team" },
  { n: "03", name: "Bookmark fold", where: "Ribbon on any upcoming event card", href: "/events" },
  { n: "05", name: "Curved paths", where: "Save an event or register; watch the badge fly", href: "/events" },
  { n: "08", name: "Thumbnail zoom", where: "Hover any event artwork", href: "/" },
  { n: "12", name: "Folder unfold", where: "Recent Events tab or a recap page", href: "/events/computer-vision-bootcamp" },
  { n: "16", name: "Meter fill", where: "Every seat bar", href: "/#numbers" },
  { n: "14", name: "Chart highlight", where: "Bead chart on the home page", href: "/#numbers" },
  { n: "19", name: "Pinch zoom", where: "Gallery lightbox and QR pass", href: "/events/computer-vision-bootcamp" },
  { n: "04", name: "Bouncing dots", where: "Email lookup in registration", href: "/events" },
  { n: "10", name: "Checkmark draw", where: "Register with an email that has registered before", href: "/events" },
  { n: "13", name: "Swipe reveal", where: "Swipe a ticket in My Pass, or press its dots", href: "/my-pass" },
  { n: "17", name: "Swipe dismissal", where: "Drawer handle, photo viewer (down), messages (either side)", href: "/events" },
  { n: "18", name: "Message stacking", where: "Save a few events quickly, then hover the pile", href: "/events" },
  { n: "20", name: "Press cancellation", where: "Press a CTA, drag off, release: no click", href: "/" },
];

const enabled = process.env.NEXT_PUBLIC_MOTION_DEMO === "true";

/**
 * Floating checklist of all 20 micro-interactions and where to find them.
 * Off by default: put NEXT_PUBLIC_MOTION_DEMO=true in .env.local to show it.
 */
export function MotionChecklist() {
  const [open, setOpen] = React.useState(false);
  const [done, setDone] = React.useState<string[]>([]);
  React.useEffect(() => {
    try {
      setDone(JSON.parse(localStorage.getItem("cis.motion-demo") ?? "[]"));
    } catch {}
  }, []);
  const toggle = (n: string) =>
    setDone((d) => {
      const next = d.includes(n) ? d.filter((x) => x !== n) : [...d, n];
      localStorage.setItem("cis.motion-demo", JSON.stringify(next));
      return next;
    });
  if (!enabled) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[65]">
      <AnimatePresence>
        {open && (
          <motion.div
            data-lenis-prevent
            initial={{ opacity: 0, y: 12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1, transition: springs.snappy }}
            exit={{ opacity: 0, y: 8, scale: 0.97, transition: { duration: 0.15, delay: 0.15 } }}
            style={{ transformOrigin: "bottom right" }}
            className="glass-strong mb-2 max-h-[70dvh] w-[min(340px,calc(100vw-2rem))] overflow-y-auto rounded-3xl p-3"
          >
            <div className="flex items-center justify-between px-2 pb-2">
              <p className="font-display font-bold text-ink">Motion demo: {done.length} of 20</p>
              <button aria-label="Close checklist" onClick={() => setOpen(false)} className="grid size-8 place-items-center rounded-full hover:bg-cobalt-50"><X className="size-4" /></button>
            </div>
            <motion.ul variants={menuList} initial="closed" animate="open" exit="closed" className="space-y-1">
              {ITEMS.map((it) => {
                const ok = done.includes(it.n);
                return (
                  <motion.li key={it.n} variants={menuItem} className="flex items-start gap-2 rounded-xl px-2 py-1.5 hover:bg-white/70">
                    <button
                      onClick={() => toggle(it.n)}
                      aria-pressed={ok}
                      aria-label={`Mark ${it.name} as tested`}
                      className={cn("mt-0.5 grid size-5 shrink-0 place-items-center rounded-md ring-1", ok ? "bg-success text-white ring-success" : "bg-white ring-ink/20")}
                    >
                      {ok && <Check className="size-3.5" />}
                    </button>
                    <AppLink href={it.href} className="min-w-0 text-left">
                      <span className="text-sm font-semibold text-ink"><span className="font-mono text-[11px] text-azure">{it.n}</span> {it.name}</span>
                      <span className="block text-xs text-ink-soft">{it.where}</span>
                    </AppLink>
                  </motion.li>
                );
              })}
            </motion.ul>
          </motion.div>
        )}
      </AnimatePresence>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label="Motion demo checklist"
        className="glass-strong flex h-11 items-center gap-2 rounded-full px-3.5 text-sm font-semibold text-cobalt sm:px-4"
      >
        <ListChecks className="size-4" /> <span className="hidden sm:inline">Motion demo</span>
      </button>
    </div>
  );
}
