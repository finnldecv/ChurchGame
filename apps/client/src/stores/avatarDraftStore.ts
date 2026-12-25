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
  /** The player changed something since the last `reset` or `untouch`. */
  edited: boolean;
  /** Ignores ids that are not in the shared list. */
  setBodyPreset: (id: string) => void;
  setOutfitColor: (id: string) => void;
  setOutfitStyle: (id: string) => void;
  /** Back to the saved choice (the default on a first visit). The creator calls it when it opens. */
  reset: () => void;
  /** Sets all three at once, for example back to the default after a refused avatar. */
  setAvatar: (avatar: Avatar) => void;
  /** Keeps what is shown, but lets a later `prefill` replace it. */
  untouch: () => void;
  /** Shows the account's saved look (Spec 50), unless the player has changed something. */
  prefill: (avatar: Avatar) => void;
}

export const useAvatarDraftStore = create<AvatarDraftState>((set) => ({
  ...readSavedAvatar(),
  edited: false,
  setBodyPreset: (id) => {
    if (isBodyPresetId(id)) set({ bodyPreset: id, edited: true });
  },
  setOutfitColor: (id) => {
    if (isOutfitColorId(id)) set({ outfitColor: id, edited: true });
  },
  setOutfitStyle: (id) => {
    if (isOutfitStyleId(id)) set({ outfitStyle: id, edited: true });
  },
  reset: () => set({ ...readSavedAvatar(), edited: false }),
  setAvatar: (avatar) =>
    set({
      bodyPreset: avatar.bodyPreset,
      outfitColor: avatar.outfitColor,
      outfitStyle: avatar.outfitStyle,
    }),
  untouch: () => set({ edited: false }),
  prefill: ({ bodyPreset, outfitColor, outfitStyle }) =>
    set((state) => (state.edited ? state : { bodyPreset, outfitColor, outfitStyle })),
}));
