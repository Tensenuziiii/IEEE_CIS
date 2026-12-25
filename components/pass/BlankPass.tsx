"use client";
import * as React from "react";
import { CoverArt } from "@/components/CoverArt";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { useStage } from "@/hooks/useStage";
import { drawBead } from "@/lib/beads";
import { PassCard } from "./PassCard";

const N = 13;

/** Stands where the QR code will be: a tray of beads with a ripple running through it. */
function BeadCode({ className }: { className?: string }) {
  const reduce = useReducedMotion();
  const stage = useStage((g, { w, h, t }) => {
    g.clearRect(0, 0, w, h);
    const cell = w / N;
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        // Three rings in the corners, like a real code.
        const cx = x < N / 2 ? 2 : N - 3, cy = y < N / 2 ? 2 : N - 3;
        const ring = Math.max(Math.abs(x - cx), Math.abs(y - cy));
        const corner = ring <= 2 && !(cx > 2 && cy > 2);
        const wave = Math.sin(Math.hypot(x - N / 2, y - N / 2) * 0.9 - t * 2.6) * 0.5 + 0.5;
        if (corner && ring === 1) continue;
        drawBead(g, (x + 0.5) * cell, (y + 0.5) * cell, cell * (corner ? 0.5 : 0.16 + wave * 0.32), corner ? (ring ? "cobalt" : "gold") : wave > 0.72 ? "gold" : "sky");
      }
    }
  }, !reduce);
  return <canvas ref={stage} aria-hidden className={className} />;
}

/** A pass that is still waiting for its owner. What they type appears on it. */
export function BlankPass({ typed = "", className }: { typed?: string; className?: string }) {
  return (
    <PassCard
      blank
      className={className}
      seed={3}
      art={<CoverArt seed={12} art="diffusion" play />}
      title="Your next event"
      when="Date and time"
      where="Room"
      name="Your name"
      detail={typed || "Your email"}
      code="Your ticket"
      qr={<div className="rounded-2xl bg-white p-2.5 shadow-[0_10px_24px_-12px_rgb(0_58_99/0.5)]"><BeadCode className="size-24 sm:size-28" /></div>}
    />
  );
}
