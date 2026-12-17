import { create } from "zustand";

export interface RemotePlayerInfo {
  id: string;
  name: string;
  /** Stable public key of the guest (empty if the server did not send one). */
  userKey: string;
}

interface RemotePlayersState {
  /** Who is here besides us. Changes only on join, leave and rename, never per frame. */
  players: RemotePlayerInfo[];
  /** Our own key, so a second tab of the same guest is never offered for muting. */
  ownUserKey: string;
  add: (player: RemotePlayerInfo) => void;
  remove: (id: string) => void;
  update: (id: string, changes: Partial<Pick<RemotePlayerInfo, "name" | "userKey">>) => void;
  setOwnUserKey: (key: string) => void;
  clear: () => void;
}

export const useRemotePlayersStore = create<RemotePlayersState>((set) => ({
  players: [],
  ownUserKey: "",
  add: (player) =>
    set((state) => ({
      players: [...state.players.filter((existing) => existing.id !== player.id), player],
    })),
  remove: (id) => set((state) => ({ players: state.players.filter((p) => p.id !== id) })),
  update: (id, changes) =>
    set((state) => {
      const current = state.players.find((p) => p.id === id);
      if (!current) return state;
      const next = { ...current, ...changes };
      if (next.name === current.name && next.userKey === current.userKey) return state;
      return { players: state.players.map((p) => (p.id === id ? next : p)) };
    }),
  setOwnUserKey: (ownUserKey) => set({ ownUserKey }),
  clear: () => set({ players: [], ownUserKey: "" }),
}));
