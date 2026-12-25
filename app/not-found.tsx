import type { Metadata } from "next";
import { LostWord } from "@/components/layout/LostWord";
import { TactileButton } from "@/components/motion/TactileButton";

export const metadata: Metadata = { title: "Page not found" };

/** The bead swarm spells 404, so the page only has to say what to do next. */
export default function NotFound() {
  return (
    <section data-cue="lost" className="relative">
      <LostWord />
      <div data-fade className="mx-auto flex min-h-svh max-w-xl flex-col items-center justify-end px-5 pb-[14svh] text-center">
        <div className="halo">
          <h1 className="text-[clamp(2.4rem,7vw,4.4rem)] font-bold leading-[0.92] tracking-[-0.05em] text-ink">This page rolled away</h1>
          <p className="mx-auto mt-4 max-w-md text-lg leading-relaxed text-ink-soft">The address may have a typo, or the event behind it was taken down.</p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <TactileButton size="lg" href="/">Go home</TactileButton>
            <TactileButton size="lg" variant="secondary" href="/events">See the events</TactileButton>
          </div>
        </div>
      </div>
    </section>
  );
}
