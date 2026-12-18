import type { TodaysVerse } from "@church/shared";
import { create } from "zustand";

export type VerseStatus = "idle" | "loading" | "ready" | "error";

interface VerseState {
  /** The card is open. */
  open: boolean;
  /** The last verse received, with the UTC date it is for. */
  verse: TodaysVerse | null;
  status: VerseStatus;

  openCard: () => void;
  closeCard: () => void;
  /**
   * Starts a fetch for the UTC date `today` unless one is running or the store already holds that
   * day's verse. Returns true when the caller should fetch.
   */
  begin: (today: string) => boolean;
  finish: (verse: TodaysVerse) => void;
  /** A failed fetch keeps a verse that is still for `today`, and shows the error otherwise. */
  fail: (today: string) => void;
  reset: () => void;
}

export const useVerseStore = create<VerseState>((set, get) => ({
  open: false,
  verse: null,
  status: "idle",

  openCard: () => set({ open: true }),
  closeCard: () => set({ open: false }),

  begin: (today) => {
    const { status, verse } = get();
    if (status === "loading") return false;
    if (status === "ready" && verse?.date === today) return false;
    set({ status: "loading" });
    return true;
  },
  finish: (verse) => set({ verse, status: "ready" }),
  fail: (today) => {
    const { verse } = get();
    set({ status: verse?.date === today ? "ready" : "error" });
  },
  reset: () => set({ open: false, verse: null, status: "idle" }),
}));
