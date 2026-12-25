import { cn } from "@/lib/utils";

/** One endless strip. The second copy is hidden from screen readers and makes the loop seamless. */
function Ribbon({ items, className, reverse }: { items: string[]; className: string; reverse?: boolean }) {
  const list = (hidden: boolean) => (
    <ul aria-hidden={hidden || undefined} className="flex shrink-0 items-center">
      {[0, 1].flatMap((copy) =>
        items.map((text) => (
          <li key={`${copy}${text}`} aria-hidden={copy > 0 || undefined} className="flex items-center whitespace-nowrap">
            <span className="px-7">{text}</span>
            <span aria-hidden className="size-[0.42em] rounded-full bg-[radial-gradient(circle_at_34%_30%,#fff,currentColor_70%)] opacity-90" />
          </li>
        )),
      )}
    </ul>
  );
  return (
    <div className={cn("absolute -inset-x-[6%] top-1/2 overflow-hidden py-4 font-display text-2xl font-bold tracking-[-0.02em] sm:py-5 sm:text-4xl", className)}>
      <div className={cn("flex w-max animate-marquee hover:[animation-play-state:paused]", reverse && "[animation-direction:reverse]")}>
        {list(false)}
        {list(true)}
      </div>
    </div>
  );
}

/** Two ribbons crossing the page: what the chapter runs, and what it is about. */
export function Ribbons() {
  return (
    <div data-fade className="relative z-10 h-60 sm:h-80">
      <Ribbon reverse items={["Neural networks", "Fuzzy systems", "Evolutionary computation"]} className="-translate-y-1/2 rotate-[4deg] bg-gold text-ink shadow-[0_18px_40px_-20px_rgb(217_119_6/0.8)]" />
      <Ribbon items={["Workshops", "Hackathons", "Tech talks", "Competitions"]} className="-translate-y-1/2 -rotate-[3.2deg] bg-gradient-to-r from-cobalt via-azure to-cobalt text-white shadow-[0_22px_44px_-18px_rgb(0_98_155/0.75)]" />
    </div>
  );
}
