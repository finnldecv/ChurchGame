import { create } from "zustand";
import {
  isBodyPresetId,
  isOutfitColorId,
  isOutfitStyleId,
  type BodyPresetId,
  type Avatar,
  type OutfitColorId,
  type OutfitStyleId,
} from "@church/shared";
import { readSavedAvatar } from "../net/avatarChoice";

interface AvatarDraftState {
  /** What the creator modal currently shows. Not sent anywhere until "Enter the church". */
  bodyPreset: BodyPresetId;
  outfitColor: OutfitColorId;
  outfitStyle: OutfitStyleId;
  /** Ignores ids that are not in the shared list. */
  setBodyPreset: (id: string) => void;
  setOutfitColor: (id: string) => void;
  setOutfitStyle: (id: string) => void;
  /** Back to the saved choice (the default on a first visit). The creator calls it when it opens. */
  reset: () => void;
  /** Sets all three at once, for example back to the default after a refused avatar. */
  setAvatar: (avatar: Avatar) => void;
}

export const useAvatarDraftStore = create<AvatarDraftState>((set) => ({
  ...readSavedAvatar(),
  setBodyPreset: (id) => {
    if (isBodyPresetId(id)) set({ bodyPreset: id });
  },
  setOutfitColor: (id) => {
    if (isOutfitColorId(id)) set({ outfitColor: id });
  },
  setOutfitStyle: (id) => {
    if (isOutfitStyleId(id)) set({ outfitStyle: id });
  },
  reset: () => set(readSavedAvatar()),
  setAvatar: (avatar) =>
    set({
      bodyPreset: avatar.bodyPreset,
      outfitColor: avatar.outfitColor,
      outfitStyle: avatar.outfitStyle,
    }),
}));
