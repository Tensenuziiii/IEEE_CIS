"use client";
import * as React from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion, useAnimationControls } from "motion/react";
import { Menu, Ticket, X } from "lucide-react";
import { Logo } from "./Logo";
import { AppLink } from "./PageTransition";
import { TactileButton } from "@/components/motion/TactileButton";
import { menuItem, menuList, springs } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { useSavedStore, useUIStore } from "@/store/useUIStore";
import { nextUp, useEvents } from "@/hooks/useEvents";

const links = [
  { href: "/", label: "Home" },
  { href: "/events", label: "Events" },
  { href: "/gallery", label: "Gallery" },
  { href: "/team", label: "Team" },
  { href: "/my-pass", label: "My Pass" },
];

function useBadge() {
  const tickets = useUIStore((s) => s.ticketCount);
  const saved = useSavedStore((s) => s.saved.length);
  const pulse = useUIStore((s) => s.badgePulse);
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);
  const controls = useAnimationControls();
  React.useEffect(() => {
    if (pulse > 0) controls.start({ scale: [1, 1.45, 1], transition: { duration: 0.45, ease: "easeOut" } });
  }, [pulse, controls]);
  return { count: mounted ? tickets + saved : 0, controls };
}

function PassBadge({ id, className }: { id: string; className?: string }) {
  const { count, controls } = useBadge();
  return (
    <motion.span
      id={id}
      animate={controls}
      className={cn("grid size-5 place-items-center rounded-full bg-gold text-xs font-bold leading-none tabular-nums text-ink transition-opacity", count === 0 && "opacity-0", className)}
    >
      {count > 0 && <>{count}<span className="sr-only"> saved events and tickets</span></>}
    </motion.span>
  );
}

export function Navbar() {
  const pathname = usePathname();
  const [open, setOpen] = React.useState(false);
  const openRegistration = useUIStore((s) => s.openRegistration);
  const { events } = useEvents();
  const next = nextUp(events);

  React.useEffect(() => setOpen(false), [pathname]);
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <header className="fixed inset-x-0 top-3 z-[60] px-3 sm:top-4 sm:px-6">
      <nav aria-label="Main" className="glass mx-auto flex h-16 max-w-[80rem] items-center justify-between rounded-full pl-4 pr-2.5 sm:pl-5">
        <Logo />
        <ul className="hidden items-center gap-1 md:flex">
          {links.map((l) => (
            <li key={l.href}>
              <AppLink
                href={l.href}
                aria-current={isActive(l.href) ? "page" : undefined}
                className={cn("relative flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition-colors", isActive(l.href) ? "text-cobalt" : "text-ink-soft hover:text-ink")}
              >
                {isActive(l.href) && (
                  <motion.span layoutId="nav-active" transition={springs.elastic} className="absolute inset-0 rounded-full bg-cobalt-50 ring-1 ring-cobalt/10" />
                )}
                <span className="relative">{l.label}</span>
                {l.href === "/my-pass" && <PassBadge id="mypass-badge" className="absolute -right-1 -top-0.5" />}
              </AppLink>
            </li>
          ))}
        </ul>
        <div className="flex items-center gap-2">
          <TactileButton
            magnetic
            size="sm"
            className="hidden h-11 px-5 sm:inline-flex"
            onClick={() => openRegistration(next ?? null)}
          >
            <Ticket /> Join / Register
          </TactileButton>
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            className="relative grid size-11 place-items-center rounded-full bg-white/70 text-ink ring-1 ring-ink/10 md:hidden"
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span key={open ? "x" : "m"} initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: 90, opacity: 0 }} transition={{ duration: 0.15 }}>
                {open ? <X className="size-5" /> : <Menu className="size-5" />}
              </motion.span>
            </AnimatePresence>
            <PassBadge id="mypass-badge-mobile" className="absolute -right-1 -top-1" />
          </button>
        </div>
      </nav>

      {/* Mobile menu: Menu Reversal (09) */}
      <AnimatePresence>
        {open && (
          <motion.div
            id="mobile-menu"
            className="glass-strong mx-auto mt-2 max-w-[80rem] overflow-hidden rounded-3xl p-3 md:hidden"
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1, transition: springs.snappy }}
            exit={{ opacity: 0, y: -8, scale: 0.98, transition: { duration: 0.18, delay: 0.12 } }}
            style={{ transformOrigin: "top" }}
          >
            <motion.ul variants={menuList} initial="closed" animate="open" exit="closed" className="flex flex-col">
              {links.map((l) => (
                <motion.li key={l.href} variants={menuItem}>
                  <AppLink
                    href={l.href}
                    className={cn("flex items-center justify-between rounded-2xl px-4 py-3.5 font-display text-lg font-semibold", isActive(l.href) ? "bg-cobalt-50 text-cobalt" : "text-ink")}
                  >
                    {l.label}
                    {l.href === "/my-pass" && <Ticket className="size-5 text-amber" />}
                  </AppLink>
                </motion.li>
              ))}
              <motion.li variants={menuItem} className="p-1 pt-2">
                <TactileButton className="w-full" size="lg" onClick={() => { setOpen(false); openRegistration(next ?? null); }}>
                  <Ticket /> Join / Register
                </TactileButton>
              </motion.li>
            </motion.ul>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
