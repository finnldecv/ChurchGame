import { create } from "zustand";
import {
  AUDIO_SAVE_DELAY_MS,
  clampVolume,
  readAudioSettings,
  writeAudioSettings,
  type AudioSettings,
} from "../settings/audioSettings";

interface AudioState extends AudioSettings {
  setMaster: (value: number) => void;
  setMusic: (value: number) => void;
  setEffects: (value: number) => void;
  setMuted: (muted: boolean) => void;
}

let saveTimer: ReturnType<typeof setTimeout> | undefined;

function scheduleSave(): void {
  if (saveTimer !== undefined) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = undefined;
    const { master, music, effects, muted } = useAudioStore.getState();
    writeAudioSettings({ master, music, effects, muted });
  }, AUDIO_SAVE_DELAY_MS);
}

/** Volume settings. Changing one updates the store at once and the stored record 300 ms later. */
export const useAudioStore = create<AudioState>((set, get) => ({
  ...readAudioSettings(),
  setMaster: (value) => {
    set({ master: clampVolume(value, get().master) });
    scheduleSave();
  },
  setMusic: (value) => {
    set({ music: clampVolume(value, get().music) });
    scheduleSave();
  },
  setEffects: (value) => {
    set({ effects: clampVolume(value, get().effects) });
    scheduleSave();
  },
  setMuted: (muted) => {
    set({ muted });
    scheduleSave();
  },
}));
