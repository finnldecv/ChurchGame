import type { FriendItem } from "@church/shared";
import { create } from "zustand";

export type FriendListStatus = "idle" | "loading" | "ready" | "error";

interface FriendState {
  status: FriendListStatus;
  /** Kept while a newer list loads, so the button's count does not flicker. */
  items: FriendItem[];
  /** Friendship ids with a change in flight. */
  busyIds: ReadonlySet<string>;
  /** Why the last accept or remove did not go through. */
  actionError?: string;
  reset: () => void;
}

const INITIAL = {
  status: "idle",
  items: [] as FriendItem[],
  busyIds: new Set<string>() as ReadonlySet<string>,
  actionError: undefined,
} as const;

/** The caller's friendships (Spec 53). Written only by `net/friendsApi`. */
export const useFriendStore = create<FriendState>((set) => ({
  ...INITIAL,
  reset: () => set(INITIAL),
}));

/** How many requests wait for this player's answer. */
export function incomingCount(items: readonly FriendItem[]): number {
  return items.filter((item) => item.incoming).length;
}
