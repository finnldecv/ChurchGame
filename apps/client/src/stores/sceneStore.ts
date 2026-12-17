import { create } from "zustand";

interface SceneState {
  ready: boolean;
  setReady: () => void;
}

export const useSceneStore = create<SceneState>((set) => ({
  ready: false,
  setReady: () => set({ ready: true }),
}));
