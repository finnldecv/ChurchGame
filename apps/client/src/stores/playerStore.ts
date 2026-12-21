import { create } from "zustand";
import {
  DEFAULT_AVATAR,
  type AnimationName,
  type Avatar,
  type EmoteName,
  type PositionCorrection,
} from "@church/shared";

export interface SpawnPosition {
  x: number;
  y: number;
  z: number;
}

interface PlayerState {
  animation: AnimationName;
  setAnimation: (animation: AnimationName) => void;
  /** Our own emote as the server has it ("" when none). Written only by `net/ownEmote.ts`. */
  emote: EmoteName | "";
  setEmote: (emote: EmoteName | "") => void;
  /** The seat we hold as the server has it ("" when standing). Written only by `net/ownSeat.ts`. */
  seatId: string;
  setSeatId: (seatId: string) => void;
  /** Our own display name, for the player card ("" before the first join). Written by `net/connection.ts`. */
  displayName: string;
  setDisplayName: (displayName: string) => void;
  /** Our own look as the server has it. Written only by `net/connection.ts` after a join. */
  avatar: Avatar;
  setAvatar: (avatar: Avatar) => void;
  /** Server-assigned spawn, set once per join. A discrete event, not per-frame data. */
  spawn: SpawnPosition | null;
  setSpawn: (spawn: SpawnPosition | null) => void;
  /** Last server correction. A new object each time, so repeats of the same pose still apply. */
  correction: PositionCorrection | null;
  setCorrection: (correction: PositionCorrection | null) => void;
}

export const usePlayerStore = create<PlayerState>((set) => ({
  animation: "idle",
  setAnimation: (animation) => set({ animation }),
  emote: "",
  setEmote: (emote) => set({ emote }),
  seatId: "",
  setSeatId: (seatId) => set({ seatId }),
  displayName: "",
  setDisplayName: (displayName) => set({ displayName }),
  avatar: DEFAULT_AVATAR,
  setAvatar: (avatar) => set({ avatar }),
  spawn: null,
  setSpawn: (spawn) => set({ spawn }),
  correction: null,
  setCorrection: (correction) => set({ correction }),
}));
