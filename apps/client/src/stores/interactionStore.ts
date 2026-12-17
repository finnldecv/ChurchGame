import { create } from "zustand";

interface InteractionState {
  /** Id of the interactable the prompt offers, or null. Written only by `useNearestInteractable`. */
  targetId: string | null;
  /** Writes only when the id differs, so subscribers do not wake for nothing. */
  setTarget: (id: string | null) => void;
  /** How many modals or popovers are open. No target is offered while above 0. */
  blocked: number;
  block: () => void;
  unblock: () => void;
}

export const useInteractionStore = create<InteractionState>((set, get) => ({
  targetId: null,
  setTarget: (id) => {
    if (get().targetId !== id) set({ targetId: id });
  },
  blocked: 0,
  block: () => set((state) => ({ blocked: state.blocked + 1 })),
  unblock: () => set((state) => ({ blocked: Math.max(0, state.blocked - 1) })),
}));
