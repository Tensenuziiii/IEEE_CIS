"use client";
import * as React from "react";
import { motion } from "motion/react";
import { ArrowUpRight, BarChart3, FileText, FolderOpen, Presentation } from "lucide-react";
import { Github } from "@/components/icons/brands";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import type { ResourceLink } from "@/types";
import { springs } from "@/lib/motion";
import { cn } from "@/lib/utils";

const icons = { slides: FileText, github: Github, deck: Presentation, report: BarChart3 };
const lean = [-3, 2, -1.5, 3];

/**
 * Folder Unfold (12): papers peek out of a closed folder. Its front flap falls
 * open in 3D (rotateX around the bottom edge) and the papers rise and straighten.
 * It stops just past flat, where only its hidden back faces the reader.
 */
export function ResourceFolder({ resources, title = "Slides and files", compact = false }: { resources: ResourceLink[]; title?: string; compact?: boolean }) {
  const [open, setOpen] = React.useState(false);
  const reduce = useReducedMotion();
  const id = React.useId();
  const ready = resources.filter((r) => r.url).length;

  return (
    <div className="group/folder relative pt-10" style={{ perspective: 1300 }}>
      <span aria-hidden className="absolute left-0 top-4 h-12 w-2/5 max-w-44 rounded-t-2xl bg-cobalt" />
      <div className="relative rounded-[1.6rem] rounded-tl-none bg-gradient-to-b from-cobalt to-cobalt-600 transform-3d">
        <motion.ul
          id={id}
          className={cn("grid gap-2.5 px-4 pb-9 pt-4 sm:gap-3", compact ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-4 sm:px-5 sm:pt-5")}
          initial={false}
          animate={open ? "open" : "closed"}
          variants={{ open: { transition: { staggerChildren: 0.06, delayChildren: 0.12 } }, closed: { transition: { staggerChildren: 0.03, staggerDirection: -1 } } }}
        >
          {resources.map((r, i) => {
            const Icon = icons[r.kind];
            const paper = (
              <>
                <span className="flex items-center justify-between text-cobalt">
                  <Icon aria-hidden className="size-5" />
                  {r.url && <ArrowUpRight aria-hidden className="size-4 transition-transform group-hover/paper:-translate-y-0.5 group-hover/paper:translate-x-0.5" />}
                </span>
                {!compact && (
                  <span aria-hidden className="hidden gap-1.5 py-1 sm:grid">
                    {[100, 86, 94, 60].map((w) => <span key={w} className="h-1 rounded-full bg-ink/[0.07]" style={{ width: `${w}%` }} />)}
                  </span>
                )}
                <span className="text-sm leading-tight">
                  <span className="block font-semibold text-ink">{r.label}</span>
                  {!r.url && <span className="text-ink-muted">Coming soon</span>}
                </span>
              </>
            );
            const paperClass = "flex h-full flex-col justify-between gap-2 rounded-xl bg-white p-3.5 shadow-[0_8px_18px_-10px_rgb(4_30_52/0.7)]";
            return (
              <motion.li
                key={r.label}
                variants={{ open: { y: 0, rotate: 0 }, closed: { y: -30, rotate: reduce ? 0 : lean[i % lean.length] } }}
                transition={springs.settle}
              >
                {r.url ? (
                  <a href={r.url} target="_blank" rel="noreferrer" tabIndex={open ? 0 : -1} className={cn(paperClass, "group/paper transition-transform duration-300", open ? "hover:-translate-y-1.5" : "group-hover/folder:-translate-y-2.5")}>{paper}</a>
                ) : (
                  <div className={cn(paperClass, "transition-transform duration-300", !open && "group-hover/folder:-translate-y-2.5")}>{paper}</div>
                )}
              </motion.li>
            );
          })}
        </motion.ul>

        <motion.button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen((o) => !o)}
          className="absolute inset-x-0 bottom-0 top-9 z-10 flex origin-bottom items-end rounded-[1.6rem] bg-gradient-to-br from-azure to-cobalt p-5 text-left text-white shadow-[0_-10px_24px_-14px_rgb(4_30_52/0.8),inset_0_1px_0_rgb(255_255_255/0.45)] backface-hidden"
          initial={false}
          animate={reduce ? { opacity: open ? 0 : 1, y: open ? "88%" : "0%" } : { rotateX: open ? -100 : 0 }}
          transition={springs.settle}
        >
          <span className={cn("flex items-center gap-3.5 transition-opacity duration-200", open && "opacity-0")}>
            <FolderOpen aria-hidden className="size-7 shrink-0" />
            <span>
              <span className="block font-display text-xl font-bold leading-tight tracking-tight">{title}</span>
              <span className="block text-sm text-white/85">{ready ? `${ready} ready to open` : `${resources.length} files on the way`}</span>
            </span>
          </span>
        </motion.button>
      </div>
      <button type="button" onClick={() => setOpen(false)} className={cn("mt-3 rounded-full text-sm font-semibold text-cobalt hover:underline", !open && "invisible")}>
        Close folder
      </button>
    </div>
  );
}
