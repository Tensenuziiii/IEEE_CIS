"use client";
import * as React from "react";
import { motion, useScroll, useTransform } from "motion/react";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { ease, settleItem } from "@/lib/motion";
import { cn } from "@/lib/utils";

/**
 * Top of an inner page: a giant title and one line of explanation. The beads fly
 * in front of the title, unless `front` keeps it above them (for when there are many).
 */
export function PageHead({ title, children, front = false }: { title: string; children: React.ReactNode; front?: boolean }) {
  const reduce = useReducedMotion();
  const { scrollY } = useScroll();
  const x = useTransform(scrollY, [0, 700], ["0vw", "-7vw"]);
  const y = useTransform(scrollY, [0, 700], [0, 130]);
  return (
    <header className={cn("relative mx-auto max-w-[84rem] px-5 sm:px-8", front ? "pt-28 sm:pt-36" : "pt-48 sm:pt-[38vw] wide:pt-36")}>
      <div data-fade className={cn("relative", !front && "-z-[15]")}>
        <motion.h1
          aria-label={title}
          key={String(reduce)}
          style={reduce ? undefined : { x, y }}
          className={cn("-ml-[0.04em] flex flex-wrap font-bold leading-[0.82] tracking-[-0.07em] text-ink", title.length > 6 ? "text-[21vw] sm:text-[clamp(4rem,min(17vw,34svh),17rem)]" : "text-[clamp(4rem,min(24vw,34svh),17rem)]")}
        >
          {title.split(" ").map((word, w) => (
            <span key={w} className="mr-[0.2em] inline-block overflow-hidden pb-[0.18em] pr-[0.06em] -mb-[0.18em]">
              {[...word].map((c, i) => (
                <motion.span
                  key={i}
                  className="inline-block"
                  initial={reduce ? false : { y: "115%", rotate: 8 }}
                  animate={{ y: "0%", rotate: 0 }}
                  transition={{ duration: 0.9, ease: ease.out, delay: 0.04 + (w * 3 + i) * 0.035 }}
                >
                  {c}
                </motion.span>
              ))}
            </span>
          ))}
        </motion.h1>
      </div>
      <div data-fade>
        <motion.div variants={settleItem} initial="hidden" animate="show" transition={{ delay: 0.3 }} className="halo mb-10 mt-7 max-w-xl [--halo-top:2.4rem] sm:mb-14">
          <p className="text-lg leading-relaxed text-ink-soft sm:text-xl">{children}</p>
        </motion.div>
      </div>
    </header>
  );
}
