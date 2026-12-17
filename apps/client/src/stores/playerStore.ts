import { create } from "zustand";
import type { AnimationName } from "@church/shared";

interface PlayerState {
  animation: AnimationName;
  setAnimation: (animation: AnimationName) => void;
}

export const usePlayerStore = create<PlayerState>((set) => ({
  animation: "idle",
  setAnimation: (animation) => set({ animation }),
}));
