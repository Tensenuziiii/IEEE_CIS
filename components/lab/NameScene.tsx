"use client";
import * as React from "react";
import { useInView } from "motion/react";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { useSceneStore } from "@/store/useSceneStore";

/** What the beads spell until someone types. */
const PROMPTS = ["HELLO", "WHO", "ARE", "YOU?"];
const MAX = 12;

/** Type a name and every bead on the page rushes to spell it. Nothing is stored. */
export function NameScene() {
  const reduce = useReducedMotion();
  const ref = React.useRef<HTMLElement>(null);
  const seen = useInView(ref, { amount: 0.4 });
  const [name, setName] = React.useState("");
  const [writing, setWriting] = React.useState(false);
  const spelled = React.useRef(false);
  const setWord = useSceneStore((s) => s.setWord);

  React.useEffect(() => {
    const typed = name.trim();
    if (typed) {
      spelled.current = true;
      const t = setTimeout(() => setWord(typed), 260); // let a burst of typing land first
      return () => clearTimeout(t);
    }
    // Someone just clicked into the box: hold still, so the beads are free the moment they type.
    if (writing && !spelled.current) return;
    spelled.current = false;
    let i = 0;
    setWord(PROMPTS[0]);
    if (!seen || reduce || writing) return;
    const t = setInterval(() => setWord(PROMPTS[++i % PROMPTS.length]), 3600);
    return () => clearInterval(t);
  }, [name, seen, reduce, writing, setWord]);

  return (
    <section ref={ref} data-cue="lab-name" aria-labelledby="name-title" className="relative">
      <div data-fade className="mx-auto flex min-h-[120svh] max-w-3xl flex-col items-center justify-end px-5 pb-[16svh] text-center sm:px-8">
        <div className="halo w-full">
          <h2 id="name-title" className="text-[clamp(1.9rem,4.4vw,3.6rem)] font-bold leading-[1.02] text-ink">
            <label htmlFor="bead-name">Now type your name</label>
          </h2>
          <input
            id="bead-name"
            value={name}
            onChange={(e) => setName(e.target.value.slice(0, MAX))}
            onFocus={() => setWriting(true)}
            onBlur={() => setWriting(false)}
            maxLength={MAX}
            autoComplete="off"
            spellCheck={false}
            placeholder="Your name"
            className="mt-6 h-20 w-full rounded-full border-2 border-white bg-white/90 px-8 text-center font-display text-3xl font-bold text-cobalt shadow-[var(--shadow-lift)] outline-none ring-2 ring-cobalt/15 transition-shadow placeholder:text-ink-muted/50 focus:ring-4 focus:ring-azure/50 sm:text-4xl"
          />
          <p className="mt-4 text-sm text-ink-soft">Every bead on the page moves to spell it. It stays on your screen and isn&apos;t saved anywhere.</p>
        </div>
      </div>
    </section>
  );
}
