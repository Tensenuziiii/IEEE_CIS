"use client";
import { motion } from "motion/react";
import { springs, DRAG_ELASTIC } from "@/lib/motion";
import { cn } from "@/lib/utils";
import * as React from "react";

/**
 * Elastic Toggle (02): a shared layoutId pill that bounces between options.
 * On narrow screens the rail is horizontally draggable with rubber-band
 * edge resistance (Edge Resistance 15).
 */
export function ElasticToggle<T extends string>({
  options, value, onChange, id, className, size = "md", counts, label,
}: {
  options: readonly T[];
  value: T;
  onChange: (v: T) => void;
  id: string;
  className?: string;
  size?: "sm" | "md";
  counts?: Partial<Record<T, number>>;
  label?: string;
}) {
  const outer = React.useRef<HTMLDivElement>(null);
  const inner = React.useRef<HTMLDivElement>(null);
  const [limit, setLimit] = React.useState(0);

  React.useEffect(() => {
    const measure = () => {
      if (!outer.current || !inner.current) return;
      setLimit(Math.min(0, outer.current.offsetWidth - inner.current.scrollWidth));
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (outer.current) ro.observe(outer.current);
    return () => ro.disconnect();
  }, [options.length]);

  // One stop for the Tab key, arrows to move between options.
  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = (options.indexOf(value) + step + options.length) % options.length;
    onChange(options[next]);
    inner.current?.querySelectorAll("button")[next]?.focus();
  };

  return (
    <div ref={outer} className={cn("max-w-full overflow-hidden rounded-full", className)}>
      <motion.div
        ref={inner}
        role="radiogroup"
        aria-label={label}
        onKeyDown={onKeyDown}
        drag={limit < 0 ? "x" : false}
        dragConstraints={{ left: limit, right: 0 }}
        dragElastic={DRAG_ELASTIC}
        dragTransition={{ bounceStiffness: 300, bounceDamping: 22 }}
        className="glass inline-flex w-max gap-1 rounded-full p-1"
      >
        {options.map((opt) => {
          const active = opt === value;
          return (
            <button
              key={opt}
              type="button"
              role="radio"
              aria-checked={active}
              tabIndex={active ? 0 : -1}
              onClick={() => onChange(opt)}
              className={cn(
                "relative rounded-full font-medium transition-colors",
                size === "sm" ? "px-4 py-2 text-sm" : "px-5 py-2.5 text-[15px]",
                active ? "text-white" : "text-ink-soft hover:text-cobalt",
              )}
            >
              {active && (
                <motion.span
                  layoutId={`pill-${id}`}
                  transition={springs.elastic}
                  className="absolute inset-0 rounded-full bg-gradient-to-br from-cobalt to-azure shadow-[0_6px_18px_-6px_rgb(0_98_155/0.6)]"
                />
              )}
              <span className="relative z-10 flex items-center gap-1.5">
                {opt}
                {counts?.[opt] !== undefined && (
                  <span className={cn("text-xs tabular-nums", active ? "text-white/85" : "text-ink-muted")}>{counts[opt]}</span>
                )}
              </span>
            </button>
          );
        })}
      </motion.div>
    </div>
  );
}
