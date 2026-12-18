import type { AreaId } from "@church/shared";
import type { AudioGroup } from "../../settings/audioSettings";
import type { PadId, Surface } from "./synth";

/**
 * Where a cue's sound comes from. `synth` is a generated placeholder. `file` is for later: the
 * Phase 5 asset pipeline puts real files under `public/assets/audio/` and only this manifest
 * changes. A file that fails to load falls back to silence with one `console.warn`.
 */
export type CueSource =
  | { type: "synth"; kind: "pad"; pad: PadId }
  | { type: "synth"; kind: "footstep"; surface: Surface; variant: 0 | 1 }
  | { type: "synth"; kind: "crackle" }
  | { type: "file"; url: string };

export interface Cue {
  id: string;
  group: AudioGroup;
  /** Gain before the group and master volumes. */
  baseGain: number;
  loop: boolean;
  source: CueSource;
}

function pad(area: PadId, baseGain: number): Cue {
  return {
    id: `music:${area}`,
    group: "music",
    baseGain,
    loop: true,
    source: { type: "synth", kind: "pad", pad: area },
  };
}

function footstep(surface: Surface, variant: 0 | 1): Cue {
  return {
    id: `step:${surface}:${variant}`,
    group: "effects",
    baseGain: surface === "stone" ? 0.5 : 0.4,
    loop: false,
    source: { type: "synth", kind: "footstep", surface, variant },
  };
}

/** The chapel is the quietest. All pads are quiet and unobtrusive. */
export const CUES = {
  "music:courtyard": pad("courtyard", 0.7),
  "music:nave": pad("nave", 0.7),
  "music:chapel": pad("chapel", 0.45),
  "music:garden": pad("garden", 0.65),
  "step:stone:0": footstep("stone", 0),
  "step:stone:1": footstep("stone", 1),
  "step:grass:0": footstep("grass", 0),
  "step:grass:1": footstep("grass", 1),
  "candle:crackle": {
    id: "candle:crackle",
    group: "effects",
    baseGain: 0.6,
    loop: true,
    source: { type: "synth", kind: "crackle" },
  },
} as const satisfies Record<string, Cue>;

export type CueId = keyof typeof CUES;

/** The music of each area. Every `AreaId` has one. */
export const AREA_MUSIC: Record<AreaId, CueId> = {
  courtyard: "music:courtyard",
  nave: "music:nave",
  chapel: "music:chapel",
  garden: "music:garden",
};

/** Which sample plays after a slider is released: the music group a pad, effects a footstep. */
export const GROUP_SAMPLE: Record<AudioGroup, CueId> = {
  music: "music:courtyard",
  effects: "step:stone:0",
};

/** How long a music sample plays after a slider is released, in ms. */
export const MUSIC_SAMPLE_MS = 1200;

/** Cross-fade length in ms. */
export const MUSIC_FADE_MS = 1500;

/** Footstep pitch variation: a random rate within this fraction of 1. */
export const FOOTSTEP_PITCH_SPREAD = 0.06;

/** Surface by area: the garden is grass, everything else stone. */
export function surfaceFor(area: AreaId | null): Surface {
  return area === "garden" ? "grass" : "stone";
}
