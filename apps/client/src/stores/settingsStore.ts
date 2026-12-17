import { create } from "zustand";
import { detectPreset, readDeviceSignals } from "../settings/detectPreset";
import type { GraphicsPreset } from "../settings/graphicsPresets";
import { loadPreset, savePreset } from "../settings/graphicsStorage";

interface SettingsState {
  preset: GraphicsPreset;
  /** True while the preset comes from auto-detect, not from a user choice. */
  isAutoDetected: boolean;
  setPreset: (preset: GraphicsPreset) => void;
}

function initialState(): Pick<SettingsState, "preset" | "isAutoDetected"> {
  const stored = loadPreset();
  if (stored) return { preset: stored, isAutoDetected: false };
  return { preset: detectPreset(readDeviceSignals()), isAutoDetected: true };
}

export const useSettingsStore = create<SettingsState>((set) => ({
  ...initialState(),
  setPreset: (preset) => {
    savePreset(preset);
    set({ preset, isAutoDetected: false });
  },
}));
