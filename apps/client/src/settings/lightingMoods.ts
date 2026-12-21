import { z } from "zod";
import { EVENING_LIGHT_COLORS, LIGHT_COLORS } from "../game/scenes/palette";

// Client-only (invariants 4 and 5): a lighting mood is a local setting, never sent to the server.
// Two moods as data, tuned in one place. Colors come from `palette.ts`.

export const LIGHTING_MOODS = ["day", "evening"] as const;
export type LightingMood = (typeof LIGHTING_MOODS)[number];
export const DEFAULT_LIGHTING: LightingMood = "day";

const moodSchema = z.enum(LIGHTING_MOODS);

/** The mood for a valid id, or null for anything else. */
export function parseLighting(value: unknown): LightingMood | null {
  const result = moodSchema.safeParse(value);
  return result.success ? result.data : null;
}

export interface LightingParameters {
  sunColor: string;
  sunIntensity: number;
  /** Direction toward the sun, not normalized. Also places the sun in the sky shader. */
  sunDirection: readonly [number, number, number];
  hemisphereSky: string;
  hemisphereGround: string;
  hemisphereIntensity: number;
  fogColor: string;
  /** Multiplies every baked `lightMapIntensity` (the interior). */
  lightmapScale: number;
  /** Multiplies lamp, candle flame, glow and candle light strength. */
  lampScale: number;
  /** Multiplies the strength of the stained-glass light shafts. */
  shaftScale: number;
  /** Sky shader: more rayleigh scattering gives a deeper sky. */
  skyRayleigh: number;
}

export const LIGHTING_PARAMETERS: Record<LightingMood, LightingParameters> = {
  day: {
    sunColor: LIGHT_COLORS.sun,
    sunIntensity: 2.2,
    sunDirection: [40, 60, 25],
    hemisphereSky: LIGHT_COLORS.hemisphereSky,
    hemisphereGround: LIGHT_COLORS.hemisphereGround,
    hemisphereIntensity: 0.9,
    fogColor: LIGHT_COLORS.fog,
    lightmapScale: 1,
    lampScale: 1,
    shaftScale: 1,
    skyRayleigh: 2,
  },
  // Initial colors; the final evening look is an art-direction call (open question).
  evening: {
    sunColor: EVENING_LIGHT_COLORS.sun,
    sunIntensity: 1.1,
    sunDirection: [55, 18, 25],
    hemisphereSky: EVENING_LIGHT_COLORS.hemisphereSky,
    hemisphereGround: EVENING_LIGHT_COLORS.hemisphereGround,
    hemisphereIntensity: 0.55,
    fogColor: EVENING_LIGHT_COLORS.fog,
    lightmapScale: 0.7,
    lampScale: 1.6,
    shaftScale: 0.45,
    skyRayleigh: 3.5,
  },
};

export const LIGHTING_LABELS: Record<LightingMood, { name: string; description: string }> = {
  day: { name: "Day", description: "Bright daylight." },
  evening: { name: "Evening", description: "Warm, low light. Candles and lamps glow more." },
};

/** Seconds a mood change takes. */
export const MOOD_TRANSITION_SECONDS = 1.5;
