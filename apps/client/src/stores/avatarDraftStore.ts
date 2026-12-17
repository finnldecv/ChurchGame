import { create } from "zustand";
import {
  DEFAULT_AVATAR,
  isBodyPresetId,
  isOutfitColorId,
  type BodyPresetId,
  type OutfitColorId,
} from "@church/shared";

interface AvatarDraftState {
  /** What the creator modal currently shows. Not sent anywhere until "Enter the church". */
  bodyPreset: BodyPresetId;
  outfitColor: OutfitColorId;
  /** Ignores ids that are not in the shared list. */
  setBodyPreset: (id: string) => void;
  setOutfitColor: (id: string) => void;
  reset: () => void;
}

export const useAvatarDraftStore = create<AvatarDraftState>((set) => ({
  bodyPreset: DEFAULT_AVATAR.bodyPreset,
  outfitColor: DEFAULT_AVATAR.outfitColor,
  setBodyPreset: (id) => {
    if (isBodyPresetId(id)) set({ bodyPreset: id });
  },
  setOutfitColor: (id) => {
    if (isOutfitColorId(id)) set({ outfitColor: id });
  },
  reset: () =>
    set({ bodyPreset: DEFAULT_AVATAR.bodyPreset, outfitColor: DEFAULT_AVATAR.outfitColor }),
}));
