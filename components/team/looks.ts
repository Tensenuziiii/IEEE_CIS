import type { Tone } from "@/lib/palette";
import type { Division } from "@/types";

/** How each division's badges are coloured. */
export interface Look {
  /** Portrait backdrop, top left to bottom right. */
  back: [Tone, Tone];
  /** The figure's beads: lit side, middle, shaded side. */
  body: [Tone, Tone, Tone];
  /** The question mark or initials. */
  mark: Tone;
  /** Lanyard and bottom band. */
  band: Tone;
  bandText: Tone;
}

/** The visitor's own badge. */
export const guest: Look = { back: ["ice", "sky"], body: ["gold", "gold", "amber"], mark: "ink", band: "ice", bandText: "ink" };

export const looks: Record<Division, Look> = {
  "Faculty Advisor": { back: ["cobalt", "navy"], body: ["sand", "gold", "amber"], mark: "white", band: "ink", bandText: "white" },
  "Core ExCom": { back: ["sky", "cobalt"], body: ["white", "ice", "sky"], mark: "amber", band: "cobalt", bandText: "white" },
  "AI & Tech": { back: ["white", "ice"], body: ["sky", "azure", "cobalt"], mark: "gold", band: "sky", bandText: "ink" },
  "Design & Media": { back: ["sand", "gold"], body: ["azure", "cobalt", "navy"], mark: "white", band: "gold", bandText: "ink" },
  "Events & PR": { back: ["canvas", "sand"], body: ["gold", "amber", "cobalt"], mark: "ink", band: "sand", bandText: "ink" },
};
