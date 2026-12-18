import { AUDIO_STORAGE_KEY } from "@church/shared";
import { z } from "zod";

export interface AudioSettings {
  master: number;
  music: number;
  effects: number;
  muted: boolean;
}

export type AudioGroup = "music" | "effects";

/** Quiet by default. Initial values, tunable. */
export const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  master: 0.8,
  music: 0.5,
  effects: 0.8,
  muted: false,
};

/** Wait this long after the last change before writing to localStorage. */
export const AUDIO_SAVE_DELAY_MS = 300;

const VERSION = 1;

type AudioStorage = Pick<Storage, "getItem" | "setItem">;

const volumeSchema = z.number().finite();
const mutedSchema = z.boolean();

/** Keeps a volume inside 0 to 1. Not a number gives `fallback`. */
export function clampVolume(value: unknown, fallback: number): number {
  const parsed = volumeSchema.safeParse(value);
  if (!parsed.success) return fallback;
  return Math.min(1, Math.max(0, parsed.data));
}

function defaultStorage(): AudioStorage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined; // storage blocked (privacy settings)
  }
}

/** The stored settings. Each field falls back on its own. Never throws. */
export function readAudioSettings(
  storage: AudioStorage | undefined = defaultStorage(),
): AudioSettings {
  const d = DEFAULT_AUDIO_SETTINGS;
  try {
    const raw = storage?.getItem(AUDIO_STORAGE_KEY);
    if (raw == null) return { ...d };
    const value: unknown = JSON.parse(raw);
    if (typeof value !== "object" || value === null) return { ...d };
    const record = value as Record<string, unknown>;
    if (record.v !== VERSION) return { ...d };
    const muted = mutedSchema.safeParse(record.muted);
    return {
      master: clampVolume(record.master, d.master),
      music: clampVolume(record.music, d.music),
      effects: clampVolume(record.effects, d.effects),
      muted: muted.success ? muted.data : d.muted,
    };
  } catch {
    return { ...d };
  }
}

/** A failed write costs only the memory: one warning. */
export function writeAudioSettings(
  settings: AudioSettings,
  storage: AudioStorage | undefined = defaultStorage(),
): void {
  try {
    storage?.setItem(AUDIO_STORAGE_KEY, JSON.stringify({ v: VERSION, ...settings }));
  } catch {
    console.warn("Could not save the audio settings on this device");
  }
}

/** Final gain of a cue: master x group x base, and 0 when muted. */
export function finalGain(settings: AudioSettings, group: AudioGroup, baseGain: number): number {
  if (settings.muted) return 0;
  return settings.master * settings[group] * baseGain;
}
