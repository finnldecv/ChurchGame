import { create } from "zustand";

interface SceneState {
  ready: boolean;
  setReady: () => void;
  // Dev-only: shows the Rapier collider wireframes. Never set in production.
  physicsDebug: boolean;
  togglePhysicsDebug: () => void;
}

export const useSceneStore = create<SceneState>((set) => ({
  ready: false,
  setReady: () => set({ ready: true }),
  physicsDebug: false,
  togglePhysicsDebug: () => set((state) => ({ physicsDebug: !state.physicsDebug })),
}));
