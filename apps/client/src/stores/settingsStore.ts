import { create } from "zustand";
import { detectPreset, readDeviceSignals } from "../settings/detectPreset";
import type { GraphicsPreset } from "../settings/graphicsPresets";
import { loadLighting, loadPreset, saveLighting, savePreset } from "../settings/graphicsStorage";
import type { LightingMood } from "../settings/lightingMoods";

interface SettingsState {
  preset: GraphicsPreset;
  /** True while the preset comes from auto-detect, not from a user choice. */
  isAutoDetected: boolean;
  /** Day or evening. A local setting: stored on this device, never sent to the server. */
  lighting: LightingMood;
  setPreset: (preset: GraphicsPreset) => void;
  setLighting: (lighting: LightingMood) => void;
}

function initialState(): Pick<SettingsState, "preset" | "isAutoDetected"> {
  const stored = loadPreset();
  if (stored) return { preset: stored, isAutoDetected: false };
  return { preset: detectPreset(readDeviceSignals()), isAutoDetected: true };
}

export const useSettingsStore = create<SettingsState>((set) => ({
  ...initialState(),
  lighting: loadLighting(),
  setPreset: (preset) => {
    savePreset(preset);
    set({ preset, isAutoDetected: false });
  },
  setLighting: (lighting) => {
    saveLighting(lighting);
    set({ lighting });
  },
}));
