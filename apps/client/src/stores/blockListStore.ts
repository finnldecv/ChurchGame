import { BLOCK_LIST_MAX, type BlockMode } from "@church/shared";
import { create } from "zustand";
import { readBlockList, writeBlockList, type SavedBlockEntry } from "../net/blockListStorage";
import { sendBlockList } from "../net/blockListSender";

interface BlockListState {
  /** The saved list: what this device has muted or blocked. */
  entries: SavedBlockEntry[];
  /** Mutes or blocks `key` (or switches the mode). False when the list is full. */
  setMode: (key: string, name: string, mode: BlockMode) => boolean;
  /** Unmutes or unblocks. */
  remove: (key: string) => void;
  /** Keeps the saved name current when a known guest shows up under a new name. */
  refreshName: (key: string, name: string) => void;
}

/** Saves the list, then tells the server (through `net/`, never from a component). */
function commit(entries: SavedBlockEntry[]): void {
  writeBlockList(entries);
  sendBlockList(entries);
}

export const useBlockListStore = create<BlockListState>((set, get) => ({
  entries: readBlockList(),
  setMode: (key, name, mode) => {
    const current = get().entries;
    const existing = current.find((entry) => entry.key === key);
    if (!existing && current.length >= BLOCK_LIST_MAX) return false;
    const entry: SavedBlockEntry = { key, name, mode, at: existing?.at ?? Date.now() };
    const entries = existing
      ? current.map((e) => (e.key === key ? entry : e))
      : [...current, entry];
    set({ entries });
    commit(entries);
    return true;
  },
  remove: (key) => {
    const current = get().entries;
    if (!current.some((entry) => entry.key === key)) return;
    const entries = current.filter((entry) => entry.key !== key);
    set({ entries });
    commit(entries);
  },
  refreshName: (key, name) => {
    const existing = get().entries.find((entry) => entry.key === key);
    if (!existing || existing.name === name) return;
    const entries = get().entries.map((e) => (e.key === key ? { ...e, name } : e));
    set({ entries });
    // The server does not keep names, so only the saved copy changes.
    writeBlockList(entries);
  },
}));
