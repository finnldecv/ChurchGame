import type { GraphicsPreset } from "./graphicsPresets";

export interface DeviceSignals {
  /** navigator.hardwareConcurrency, or undefined when unknown. */
  cores: number | undefined;
  /** navigator.deviceMemory in GB, or undefined when unknown. */
  memoryGb: number | undefined;
  isTouch: boolean;
}

const LOW_END_CORES = 4;
const LOW_END_MEMORY_GB = 4;

/**
 * Picks the default preset. Missing signals count as mid-range. Beautiful is
 * never chosen automatically: the user opts in to the costliest preset.
 */
export function detectPreset({ cores, memoryGb, isTouch }: DeviceSignals): GraphicsPreset {
  const fewCores = cores !== undefined && cores <= LOW_END_CORES;
  const littleMemory = memoryGb !== undefined && memoryGb <= LOW_END_MEMORY_GB;
  if (littleMemory) return "super-light";
  if (isTouch && fewCores) return "super-light";
  return "balanced";
}

/** Reads the signals from the browser. Kept apart so detectPreset stays pure. */
export function readDeviceSignals(): DeviceSignals {
  const nav = navigator as Navigator & { deviceMemory?: number };
  return {
    cores: nav.hardwareConcurrency || undefined,
    memoryGb: nav.deviceMemory,
    isTouch: window.matchMedia("(pointer: coarse)").matches || nav.maxTouchPoints > 0,
  };
}
