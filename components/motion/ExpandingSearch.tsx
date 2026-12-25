"use client";
import * as React from "react";
import { AnimatePresence, motion } from "motion/react";
import { Search, X } from "lucide-react";
import { springs } from "@/lib/motion";
import { cn } from "@/lib/utils";

/**
 * Expanding Search (07): a frosted pill that springs open into a full input
 * on click/focus and collapses back once it is cleared and blurred.
 * Uses layout animation (transform-based) instead of animating width.
 */
export function ExpandingSearch({
  value, onChange, placeholder = "Search…", className, label = "Search",
}: { value: string; onChange: (v: string) => void; placeholder?: string; className?: string; label?: string }) {
  const [focused, setFocused] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const open = focused || value.length > 0;

  return (
    <motion.div
      layout
      transition={springs.elastic}
      onClick={() => inputRef.current?.focus()}
      className={cn(
        "glass flex h-11 cursor-text items-center overflow-hidden rounded-full",
        open ? "w-full sm:w-72" : "w-11",
        className,
      )}
      style={{ borderRadius: 999 }}
    >
      <motion.span layout="position" className="grid size-11 shrink-0 place-items-center text-cobalt">
        <Search className="size-4.5" aria-hidden />
      </motion.span>
      <input
        ref={inputRef}
        value={value}
        aria-label={label}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onKeyDown={(e) => e.key === "Escape" && (onChange(""), inputRef.current?.blur())}
        placeholder={placeholder}
        className={cn(
          "h-full min-w-0 flex-1 bg-transparent pr-2 text-sm text-ink outline-none placeholder:text-ink-muted/80",
          !open && "pointer-events-none w-0 opacity-0",
        )}
      />
      <AnimatePresence>
        {value && (
          <motion.button
            type="button"
            aria-label="Clear search"
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.6 }}
            transition={springs.snappy}
            onMouseDown={(e) => e.preventDefault()}
            onClick={(e) => {
              e.stopPropagation();
              onChange("");
            }}
            className="mr-1.5 grid size-8 shrink-0 place-items-center rounded-full text-ink-muted hover:bg-cobalt-50 hover:text-cobalt"
          >
            <X className="size-4" />
          </motion.button>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
