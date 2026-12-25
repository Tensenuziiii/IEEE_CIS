"use client";
import dynamic from "next/dynamic";

const GlobalSceneCanvas = dynamic(() => import("./GlobalSceneCanvas"), { ssr: false });

/**
 * Page backdrop, back to front: a soft colour wash (-z-20), giant headlines
 * that beads can pass in front of (-z-15), and the bead canvas (-z-10).
 */
export function BackgroundScene() {
  return (
    <>
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 -z-20 bg-canvas bg-[radial-gradient(60%_50%_at_82%_18%,rgb(2_132_199/0.10),transparent),radial-gradient(50%_45%_at_8%_92%,rgb(217_119_6/0.07),transparent)]"
      />
      <GlobalSceneCanvas />
    </>
  );
}
