import { GRAPHICS_PARAMETERS, type GraphicsParameters } from "../settings/graphicsPresets";
import type { LightingMood } from "../settings/lightingMoods";
import { useSettingsStore } from "../stores/settingsStore";

/** Resolved parameters of the active preset. Re-renders only when the preset changes. */
export function useGraphicsSettings(): GraphicsParameters {
  return useSettingsStore((state) => GRAPHICS_PARAMETERS[state.preset]);
}

/** The chosen lighting mood. Re-renders only when it changes. */
export function useLighting(): LightingMood {
  return useSettingsStore((state) => state.lighting);
}
