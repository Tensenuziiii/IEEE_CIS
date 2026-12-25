"use client";
import * as React from "react";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { useStage } from "@/hooks/useStage";
import { artFor, artworks, layOut } from "@/lib/art";
import { cn } from "@/lib/utils";
import type { CisEvent, EventArt, EventCategory } from "@/types";

interface Props {
  seed: number;
  art?: EventArt;
  category?: EventCategory;
  /** A real picture. When set it replaces the artwork. */
  src?: string;
  alt?: string;
  /** Animate now. Otherwise the artwork moves while its card is hovered or focused. */
  play?: boolean;
  /** Above 1 crops in, for variations on the same theme. */
  zoom?: number;
  className?: string;
}

/** Event artwork made of beads (lib/art.ts), used until there is a real photo. */
export function CoverArt({ seed, art, category, src, alt = "", play, zoom = 1, className }: Props) {
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={alt} loading="lazy" className={cn("size-full object-cover", className)} draggable={false} />;
  }
  return <Painted seed={seed} art={artFor(art, category)} alt={alt} play={play} zoom={zoom} className={className} />;
}

/** Shorthand for an event's own cover. */
export function EventCover({ event, ...rest }: { event: CisEvent } & Omit<Props, "seed" | "art" | "category" | "src">) {
  return <CoverArt seed={event.coverSeed} art={event.art} category={event.category} src={event.coverImage} {...rest} />;
}

function Painted({ seed, art, alt, play, zoom, className }: { seed: number; art: EventArt; alt: string; play?: boolean; zoom: number; className?: string }) {
  const reduce = useReducedMotion();
  const [hot, setHot] = React.useState(false);
  const picture = React.useRef<{ key: string; draw: ReturnType<typeof layOut> } | null>(null);
  const clock = React.useRef(0.8); // every artwork looks its best around here

  const canvas = useStage((g, { w, h, dt }) => {
    clock.current += dt;
    const key = `${art}:${seed}:${zoom}:${Math.round(w)}x${Math.round(h)}`;
    if (picture.current?.key !== key) picture.current = { key, draw: layOut(art, w, h, seed, zoom) };
    picture.current.draw(g, clock.current);
  }, !reduce && (play ?? hot));

  React.useEffect(() => {
    const card = play === undefined ? canvas.current?.closest("[data-art-trigger], a, button, article") : null;
    if (!card) return;
    const on = () => setHot(true), off = () => setHot(false);
    card.addEventListener("pointerenter", on);
    card.addEventListener("pointerleave", off);
    card.addEventListener("focusin", on);
    card.addEventListener("focusout", off);
    return () => {
      card.removeEventListener("pointerenter", on);
      card.removeEventListener("pointerleave", off);
      card.removeEventListener("focusin", on);
      card.removeEventListener("focusout", off);
    };
  }, [canvas, play]);

  return (
    <canvas
      ref={canvas}
      role={alt ? "img" : undefined}
      aria-label={alt || undefined}
      aria-hidden={alt ? undefined : true}
      className={cn("block size-full", className)}
      style={{ background: artworks[art].background }}
    />
  );
}
