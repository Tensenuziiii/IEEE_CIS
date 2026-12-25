/** Theme colours for anything drawn on a canvas (CSS uses the same values from app/globals.css). */
export const palette = {
  canvas: "#F6F9FC",
  ink: "#0B1A2C",
  inkSoft: "#3B4C63",
  inkMuted: "#5B6B80",
  navy: "#003A63",
  cobalt: "#00629B",
  azure: "#0284C7",
  sky: "#38BDF8",
  ice: "#BAE6FD",
  amber: "#D97706",
  gold: "#F59E0B",
  sand: "#FCD9A4",
  white: "#FFFFFF",
} as const;

export type Tone = keyof typeof palette;

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];

/** Blend two hex colours. */
export function mix(a: string, b: string, t: number) {
  const p = rgb(a), q = rgb(b);
  return `rgb(${p.map((v, i) => Math.round(v + (q[i] - v) * t)).join(" ")})`;
}

/** The same colour, see-through. */
export function fade(hex: string, alpha: number) {
  return `rgb(${rgb(hex).join(" ")} / ${alpha})`;
}
