import { create } from "zustand";
import type { AreaId } from "@church/shared";

interface AreaState {
  /** The area the local player stands in, or null outside every area or while not joined. */
  area: AreaId | null;
  /** Writes only when the area changes, so subscribers re-render on a real change and no more. */
  setArea: (area: AreaId | null) => void;
}

export const useAreaStore = create<AreaState>((set, get) => ({
  area: null,
  setArea: (area) => {
    if (get().area !== area) set({ area });
  },
}));
