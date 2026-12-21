import { parsePreset, type GraphicsPreset } from "./graphicsPresets";
import { DEFAULT_LIGHTING, parseLighting, type LightingMood } from "./lightingMoods";

export const GRAPHICS_STORAGE_KEY = "church.graphicsPreset";

/** Returns the stored choice, or null if missing, invalid or unreadable. */
export function loadPreset(): GraphicsPreset | null {
  try {
    return parsePreset(localStorage.getItem(GRAPHICS_STORAGE_KEY));
  } catch {
    // Private mode or blocked storage can throw.
    return null;
  }
}

export function savePreset(preset: GraphicsPreset): void {
  try {
    localStorage.setItem(GRAPHICS_STORAGE_KEY, preset);
  } catch {
    // Not persisted. The choice still applies for this session.
  }
}

export const LIGHTING_STORAGE_KEY = "church.lighting";

/** The stored lighting mood. Missing, invalid or unreadable storage gives Day. Never throws. */
export function loadLighting(): LightingMood {
  try {
    return parseLighting(localStorage.getItem(LIGHTING_STORAGE_KEY)) ?? DEFAULT_LIGHTING;
  } catch {
    return DEFAULT_LIGHTING;
  }
}

export function saveLighting(mood: LightingMood): void {
  try {
    localStorage.setItem(LIGHTING_STORAGE_KEY, mood);
  } catch {
    // Not persisted. The choice still applies for this session.
  }
}
