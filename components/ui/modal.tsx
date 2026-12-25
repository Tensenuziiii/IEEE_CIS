"use client";
import * as React from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { getLenis } from "@/components/layout/SmoothScroll";
import { useDialog } from "@/hooks/useDialog";
import { useUIStore } from "@/store/useUIStore";
import { cn } from "@/lib/utils";

/** Accessible modal shell with smooth backdrop + panel transitions. */
export function Modal({
  open, onClose, children, label, className, backdropClassName,
}: {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  label: string;
  className?: string;
  backdropClassName?: string;
}) {
  const panel = React.useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);

  useDialog(panel, open, onClose);

  React.useEffect(() => {
    if (!open) return;
    getLenis()?.stop();
    return () => {
      if (!useUIStore.getState().drawerOpen) getLenis()?.start();
    };
  }, [open]);

  if (!mounted) return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center p-3 sm:p-6" role="dialog" aria-modal="true" aria-label={label} data-lenis-prevent>
          <motion.div
            className={cn("absolute inset-0 bg-[#0b1a2c]/40 backdrop-blur-sm", backdropClassName)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            ref={panel}
            className={cn("relative w-full", className)}
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1, transition: { type: "spring", stiffness: 320, damping: 28 } }}
            exit={{ opacity: 0, y: 16, scale: 0.97, transition: { duration: 0.18 } }}
          >
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
