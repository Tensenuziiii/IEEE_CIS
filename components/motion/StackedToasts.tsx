"use client";
import * as React from "react";
import { AnimatePresence, motion, type PanInfo } from "motion/react";
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from "lucide-react";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { springs } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { useUIStore, type Toast } from "@/store/useUIStore";

const icons = { success: CheckCircle2, info: Info, warning: AlertTriangle, error: XCircle };
const tones = { success: "text-success", info: "text-azure", warning: "text-amber", error: "text-danger" };
const TOAST_H = 72;
const GAP = 10;
const VISIBLE = 4;
const STAYS = 4200;

/**
 * Message Stacking (18) + Swipe Dismissal (17).
 * Messages pile up in depth, fan out on hover or focus, leave by themselves
 * (waiting while fanned out) and can be flicked away to either side. They sit at
 * the top of a phone and bottom left on wider screens, clear of the pass and its buttons.
 */
export function StackedToasts() {
  const toasts = useUIStore((s) => s.toasts);
  const [expanded, setExpanded] = React.useState(false);
  const [phone, setPhone] = React.useState(false);
  const newestFirst = [...toasts].reverse();

  React.useEffect(() => {
    const mq = window.matchMedia("(max-width: 639px)");
    const read = () => setPhone(mq.matches);
    read();
    mq.addEventListener("change", read);
    return () => mq.removeEventListener("change", read);
  }, []);

  return (
    <div
      aria-live="polite"
      aria-label="Messages"
      className="pointer-events-none fixed inset-x-3 top-3 z-[80] sm:inset-x-auto sm:bottom-5 sm:left-5 sm:top-auto sm:w-96"
      style={{ height: expanded ? Math.min(newestFirst.length, VISIBLE) * (TOAST_H + GAP) : TOAST_H }}
      onMouseEnter={() => setExpanded(true)}
      onMouseLeave={() => setExpanded(false)}
      onFocus={() => setExpanded(true)}
      onBlur={() => setExpanded(false)}
    >
      <AnimatePresence initial={false}>
        {newestFirst.map((t, i) => <ToastCard key={t.id} toast={t} index={i} expanded={expanded} grow={phone ? 1 : -1} />)}
      </AnimatePresence>
    </div>
  );
}

/** `grow` is the way the pile grows: down the screen (1) or up it (-1). */
function ToastCard({ toast, index, expanded, grow }: { toast: Toast; index: number; expanded: boolean; grow: 1 | -1 }) {
  const reduce = useReducedMotion();
  const dismissToast = useUIStore((s) => s.dismissToast);
  const dismiss = React.useCallback(() => dismissToast(toast.id), [dismissToast, toast.id]);
  const Icon = icons[toast.tone];
  const hidden = index >= VISIBLE;
  const flung = React.useRef(0);
  const leavesAt = React.useRef(0);

  React.useEffect(() => {
    if (expanded) return;
    leavesAt.current ||= Date.now() + STAYS;
    // After being fanned out, stay long enough to finish reading.
    const id = setTimeout(dismiss, Math.max(1400, leavesAt.current - Date.now()));
    return () => clearTimeout(id);
  }, [expanded, dismiss]);

  return (
    <motion.div
      role="status"
      className={cn("pointer-events-auto absolute inset-x-0", grow === 1 ? "top-0 origin-top" : "bottom-0 origin-bottom")}
      style={{ zIndex: 100 - index, height: TOAST_H }}
      variants={{
        enter: reduce ? { opacity: 0 } : { opacity: 0, y: -grow * 50, scale: 0.9 },
        rest: expanded
          ? { y: grow * index * (TOAST_H + GAP), scale: 1, opacity: hidden ? 0 : 1 }
          : { y: grow * index * 12, scale: 1 - index * 0.05, opacity: hidden ? 0 : 1 - index * 0.18 },
        leave: () => ({ opacity: 0, x: flung.current * 220, scale: flung.current ? 1 : 0.92, transition: { duration: 0.2 } }),
      }}
      initial="enter"
      animate="rest"
      exit="leave"
      transition={springs.settle}
      drag="x"
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.9}
      dragSnapToOrigin
      onDragEnd={(_, info: PanInfo) => {
        if (Math.abs(info.offset.x) < 90 && Math.abs(info.velocity.x) < 500) return;
        flung.current = Math.sign(info.offset.x);
        dismiss();
      }}
    >
      <div className="glass-strong flex h-full items-center gap-3.5 rounded-3xl pl-5 pr-3 shadow-[0_18px_40px_-18px_rgb(0_98_155/0.45)]">
        <Icon className={cn("size-6 shrink-0", tones[toast.tone])} aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="truncate font-display font-bold leading-tight text-ink">{toast.title}</p>
          {toast.description && <p className="truncate text-sm text-ink-soft">{toast.description}</p>}
        </div>
        <button onClick={dismiss} aria-label="Dismiss" className="grid size-10 shrink-0 place-items-center rounded-full text-ink-muted hover:bg-cobalt-50 hover:text-cobalt"><X className="size-4" /></button>
      </div>
    </motion.div>
  );
}
