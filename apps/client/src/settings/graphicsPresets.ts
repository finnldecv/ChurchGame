import { z } from "zod";

// Client-only. The server never needs graphics presets (invariant 4 n/a).

export const GRAPHICS_PRESETS = ["super-light", "balanced", "beautiful"] as const;
export type GraphicsPreset = (typeof GRAPHICS_PRESETS)[number];

const presetSchema = z.enum(GRAPHICS_PRESETS);

/** Returns the preset for a valid id, or null for anything else. */
export function parsePreset(value: unknown): GraphicsPreset | null {
  const result = presetSchema.safeParse(value);
  return result.success ? result.data : null;
}

export interface GraphicsParameters {
  /** Upper bound of the canvas device pixel ratio. */
  pixelRatioMax: number;
  /** Shadow map side in pixels. 0 means shadows are off. */
  shadowMapSize: number;
  antialias: boolean;
  /** Camera far plane and linear fog far distance, in meters. */
  drawDistance: number;
  bloom: boolean;
  /** Candle flame and glow shader flicker (Spec 36). Off means a still flame and no glow. */
  candleGlow: boolean;
  /** Light shafts in the nave. 0 means none. */
  lightShafts: number;
  /** Dust motes drifting in the shafts. 0 means none. */
  dustMotes: number;
}

// Initial values, tuned on real devices in the Spec 08 performance pass.
export const GRAPHICS_PARAMETERS: Record<GraphicsPreset, GraphicsParameters> = {
  "super-light": {
    pixelRatioMax: 1,
    shadowMapSize: 0,
    antialias: false,
    drawDistance: 80,
    bloom: false,
    candleGlow: false,
    lightShafts: 0,
    dustMotes: 0,
  },
  balanced: {
    pixelRatioMax: 1.5,
    shadowMapSize: 1024,
    antialias: true,
    drawDistance: 150,
    bloom: false,
    candleGlow: true,
    lightShafts: 6,
    dustMotes: 40,
  },
  beautiful: {
    pixelRatioMax: 2,
    shadowMapSize: 2048,
    antialias: true,
    drawDistance: 250,
    bloom: true,
    candleGlow: true,
    lightShafts: 6,
    dustMotes: 120,
  },
};

export const GRAPHICS_PRESET_LABELS: Record<GraphicsPreset, { name: string; description: string }> =
  {
    "super-light": {
      name: "Super light",
      description: "Smoothest on older phones. No shadows, shorter view.",
    },
    balanced: {
      name: "Balanced",
      description: "Soft shadows and a longer view. Good for most devices.",
    },
    beautiful: {
      name: "Beautiful",
      description: "Sharpest image, best shadows and a soft glow. Needs a strong device.",
    },
  };

/** Fog starts at this fraction of the draw distance. */
export const FOG_NEAR_RATIO = 0.4;
