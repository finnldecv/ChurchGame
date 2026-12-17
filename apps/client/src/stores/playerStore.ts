import { create } from "zustand";
import type { AnimationName } from "@church/shared";

export interface SpawnPosition {
  x: number;
  y: number;
  z: number;
}

interface PlayerState {
  animation: AnimationName;
  setAnimation: (animation: AnimationName) => void;
  /** Server-assigned spawn, set once per join. A discrete event, not per-frame data. */
  spawn: SpawnPosition | null;
  setSpawn: (spawn: SpawnPosition | null) => void;
}

export const usePlayerStore = create<PlayerState>((set) => ({
  animation: "idle",
  setAnimation: (animation) => set({ animation }),
  spawn: null,
  setSpawn: (spawn) => set({ spawn }),
}));
