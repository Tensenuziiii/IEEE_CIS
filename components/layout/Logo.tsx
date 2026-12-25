import { cn } from "@/lib/utils";
import { AppLink } from "./PageTransition";

export function LogoMark({ className }: { className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/ieee-cis-mark.png"
      alt=""
      aria-hidden
      className={cn("size-9 rounded-xl bg-white object-contain p-0.5 shadow-sm ring-1 ring-ink/10", className)}
    />
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <AppLink href="/" className={cn("flex items-center", className)} aria-label="IEEE Computational Intelligence Society home">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/ieee-cis-logo.jpg"
        alt="IEEE Computational Intelligence Society"
        className="h-10 w-auto object-contain mix-blend-multiply sm:h-11"
      />
    </AppLink>
  );
}
