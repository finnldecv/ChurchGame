import { create } from "zustand";

export interface MoveTarget {
  x: number;
  z: number;
}

interface MoveTargetState {
  target: MoveTarget | null;
  setTarget: (target: MoveTarget) => void;
  clearTarget: () => void;
}

// Written on discrete events only (click, arrival, cancel), never per frame.
export const useMoveTargetStore = create<MoveTargetState>((set) => ({
  target: null,
  setTarget: (target) => set({ target }),
  clearTarget: () => set((state) => (state.target ? { target: null } : state)),
}));
