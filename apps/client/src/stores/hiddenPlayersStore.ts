import { create } from "zustand";

interface HiddenPlayersState {
  /** Session ids to hide: everyone with a block to or from us. The server decides. */
  ids: ReadonlySet<string>;
  set: (ids: readonly string[]) => void;
  clear: () => void;
}

const EMPTY: ReadonlySet<string> = new Set();

export const useHiddenPlayersStore = create<HiddenPlayersState>((set) => ({
  ids: EMPTY,
  set: (ids) => set({ ids: new Set(ids) }),
  clear: () => set({ ids: EMPTY }),
}));
