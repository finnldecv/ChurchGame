import { create } from "zustand";

export interface RemotePlayerInfo {
  id: string;
  name: string;
}

interface RemotePlayersState {
  /** Who is here besides us. Changes only on join, leave and rename, never per frame. */
  players: RemotePlayerInfo[];
  add: (player: RemotePlayerInfo) => void;
  remove: (id: string) => void;
  rename: (id: string, name: string) => void;
  clear: () => void;
}

export const useRemotePlayersStore = create<RemotePlayersState>((set) => ({
  players: [],
  add: (player) =>
    set((state) => ({
      players: [...state.players.filter((existing) => existing.id !== player.id), player],
    })),
  remove: (id) => set((state) => ({ players: state.players.filter((p) => p.id !== id) })),
  rename: (id, name) =>
    set((state) => ({
      players: state.players.map((p) => (p.id === id && p.name !== name ? { ...p, name } : p)),
    })),
  clear: () => set({ players: [] }),
}));
