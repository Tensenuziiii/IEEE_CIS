"use client";
import * as React from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { NeuralMorphField } from "./NeuralMorphField";
import { CAMERA_Z, FOV } from "./swarm";

const DESKTOP_BEADS = 14000;
const PHONE_BEADS = 5600; // 60% fewer

/** Each step trades detail for speed. Frosted glass is the first big saving after resolution. */
const TIERS = [
  { dpr: 1.5, share: 1, glass: true },
  { dpr: 1.15, share: 1, glass: true },
  { dpr: 1, share: 0.75, glass: false },
  { dpr: 1, share: 0.5, glass: false },
] as const;
const KEY = "cis.quality.v1";

/** Watches real frame times and steps down a tier when the machine can't hold ~50 fps. */
function Governor({ tier, onSlow }: { tier: number; onSlow: () => void }) {
  const setDpr = useThree((s) => s.setDpr);
  const seen = React.useRef({ warm: 0, slow: 0, n: 0 });
  React.useEffect(() => {
    setDpr(Math.min(window.devicePixelRatio || 1, TIERS[tier].dpr));
    seen.current = { warm: 0, slow: 0, n: 0 };
  }, [tier, setDpr]);
  useFrame((_, dt) => {
    const s = seen.current;
    s.warm += dt;
    if (s.warm < 2.5 || dt > 0.25) return; // ignore loading and tab switches
    s.n++;
    if (dt > 1 / 48) s.slow++;
    if (s.n >= 90) {
      if (s.slow > 45) onSlow();
      s.n = s.slow = 0;
    }
  });
  return null;
}

/**
 * The single, persistent WebGL canvas. Mounted once in app/layout.tsx through a
 * client-only import, so it never reloads between pages.
 *  - pixel ratio clamped to 1–1.5, and lowered automatically on slow machines
 *  - 60% fewer beads on phones
 *  - paused while the tab is hidden
 *  - prefers-reduced-motion: a still frame, redrawn only when the section changes
 */
export default function GlobalSceneCanvas() {
  const [visible, setVisible] = React.useState(true);
  const [env, setEnv] = React.useState<{ phone: boolean; still: boolean } | null>(null);
  const [tier, setTier] = React.useState(0);

  React.useEffect(() => {
    const phone = window.matchMedia("(max-width: 767px)");
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setEnv({ phone: phone.matches, still: still.matches });
    update();
    setTier(Math.min(TIERS.length - 1, Number(sessionStorage.getItem(KEY)) || 0));
    const onVis = () => setVisible(document.visibilityState === "visible");
    phone.addEventListener("change", update);
    still.addEventListener("change", update);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      phone.removeEventListener("change", update);
      still.removeEventListener("change", update);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  React.useEffect(() => {
    document.documentElement.dataset.glass = TIERS[tier].glass ? "frosted" : "plain";
    sessionStorage.setItem(KEY, String(tier));
  }, [tier]);

  const slower = React.useCallback(() => setTier((t) => Math.min(TIERS.length - 1, t + 1)), []);

  if (!env) return null;
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10">
      <Canvas
        dpr={[1, 1.5]}
        frameloop={!visible ? "never" : env.still ? "demand" : "always"}
        camera={{ position: [0, 0, CAMERA_Z], fov: FOV, near: 0.1, far: 60 }}
        gl={{ alpha: true, antialias: true, powerPreference: "high-performance", premultipliedAlpha: true }}
        onCreated={({ gl }) => gl.setClearColor(0x000000, 0)}
      >
        {!env.still && <Governor tier={tier} onSlow={slower} />}
        <NeuralMorphField count={env.phone ? PHONE_BEADS : DESKTOP_BEADS} share={TIERS[tier].share} still={env.still} />
      </Canvas>
    </div>
  );
}
