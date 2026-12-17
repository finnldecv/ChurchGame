import { create } from "zustand";
import type { AnimationName, EmoteName, PositionCorrection } from "@church/shared";

export interface SpawnPosition {
  x: number;
  y: number;
  z: number;
}

interface PlayerState {
  animation: AnimationName;
  setAnimation: (animation: AnimationName) => void;
  /** Our own emote as the server has it ("" when none). Written only by `net/ownEmote.ts`. */
  emote: EmoteName | "";
  setEmote: (emote: EmoteName | "") => void;
  /** Server-assigned spawn, set once per join. A discrete event, not per-frame data. */
  spawn: SpawnPosition | null;
  setSpawn: (spawn: SpawnPosition | null) => void;
  /** Last server correction. A new object each time, so repeats of the same pose still apply. */
  correction: PositionCorrection | null;
  setCorrection: (correction: PositionCorrection | null) => void;
}

export const usePlayerStore = create<PlayerState>((set) => ({
  animation: "idle",
  setAnimation: (animation) => set({ animation }),
  emote: "",
  setEmote: (emote) => set({ emote }),
  spawn: null,
  setSpawn: (spawn) => set({ spawn }),
  correction: null,
  setCorrection: (correction) => set({ correction }),
}));
