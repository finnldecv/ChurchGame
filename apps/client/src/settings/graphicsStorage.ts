import { parsePreset, type GraphicsPreset } from "./graphicsPresets";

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
