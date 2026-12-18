import type { PrayerRequestItem } from "@church/shared";
import { create } from "zustand";

export type PrayerLoadState = "idle" | "loading" | "ready" | "error";

interface PrayerWallState {
  open: boolean;
  /** Newest first. */
  items: readonly PrayerRequestItem[];
  /** Pass to the server for the next page, or null at the end. */
  nextCursor: string | null;
  /** State of the first page (open and Refresh). */
  load: PrayerLoadState;
  /** The fixed message for a failed load, or null. */
  loadError: string | null;
  loadingMore: boolean;
  moreError: string | null;
  /** The compose box text. Kept while the wall stays open. */
  text: string;
  posting: boolean;
  postError: string | null;
  /** Ids with a pray or delete in flight, so a button cannot be pressed twice. */
  busyIds: ReadonlySet<string>;
  /** The last pray or delete failure, shown above the list. */
  actionError: string | null;

  openWall: () => void;
  closeWall: () => void;
  setText: (text: string) => void;

  /** Starts a first-page load. Returns a ticket: only the latest ticket's answer is used. */
  beginLoad: () => number;
  finishLoad: (
    ticket: number,
    items: readonly PrayerRequestItem[],
    nextCursor: string | null,
  ) => void;
  failLoad: (ticket: number, message: string) => void;

  beginMore: () => number | null;
  finishMore: (
    ticket: number,
    items: readonly PrayerRequestItem[],
    nextCursor: string | null,
  ) => void;
  failMore: (ticket: number, message: string) => void;

  beginPost: () => boolean;
  finishPost: (item: PrayerRequestItem) => void;
  failPost: (message: string) => void;

  setBusy: (id: string, busy: boolean) => void;
  markPrayed: (id: string, prayedCount: number) => void;
  remove: (id: string) => void;
  setActionError: (message: string | null) => void;
  reset: () => void;
}

/** Newest first, no repeated ids. Where an id repeats, the first one given wins. */
function mergeItems(...lists: readonly (readonly PrayerRequestItem[])[]): PrayerRequestItem[] {
  const seen = new Set<string>();
  const merged: PrayerRequestItem[] = [];
  for (const list of lists) {
    for (const item of list) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      merged.push(item);
    }
  }
  return merged.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

let loadTicket = 0;
let moreTicket = 0;
/** Items added by this player (a post) while a first-page load was in flight. */
let postedDuringLoad: PrayerRequestItem[] = [];
/** Ids removed or counts changed while a load was in flight, applied to its answer. */
let removedDuringLoad = new Set<string>();
let prayedDuringLoad = new Map<string, number>();

function resetLoadTracking() {
  postedDuringLoad = [];
  removedDuringLoad = new Set();
  prayedDuringLoad = new Map();
}

const initial = {
  open: false,
  items: [] as readonly PrayerRequestItem[],
  nextCursor: null as string | null,
  load: "idle" as PrayerLoadState,
  loadError: null as string | null,
  loadingMore: false,
  moreError: null as string | null,
  text: "",
  posting: false,
  postError: null as string | null,
  busyIds: new Set<string>() as ReadonlySet<string>,
  actionError: null as string | null,
};

export const usePrayerWallStore = create<PrayerWallState>((set, get) => ({
  ...initial,

  openWall: () => set({ open: true }),
  closeWall: () => {
    // A late answer for a closed wall must not touch the next opening.
    loadTicket += 1;
    moreTicket += 1;
    resetLoadTracking();
    set({ ...initial, busyIds: new Set() });
  },
  setText: (text) => set({ text, postError: null }),

  beginLoad: () => {
    loadTicket += 1;
    moreTicket += 1; // a "load more" for the old list is moot
    resetLoadTracking();
    set({
      load: "loading",
      loadError: null,
      loadingMore: false,
      moreError: null,
      actionError: null,
    });
    return loadTicket;
  },
  finishLoad: (ticket, items, nextCursor) => {
    if (ticket !== loadTicket) return;
    const posted = postedDuringLoad.filter((item) => !removedDuringLoad.has(item.id));
    const fresh = items
      .filter((item) => !removedDuringLoad.has(item.id))
      .map((item) => {
        const count = prayedDuringLoad.get(item.id);
        return count === undefined
          ? item
          : { ...item, prayedByMe: true, prayedCount: Math.max(count, item.prayedCount) };
      });
    resetLoadTracking();
    set({ items: mergeItems(posted, fresh), nextCursor, load: "ready", loadError: null });
  },
  failLoad: (ticket, message) => {
    if (ticket !== loadTicket) return;
    resetLoadTracking();
    set({ load: "error", loadError: message });
  },

  beginMore: () => {
    const { nextCursor, loadingMore, load } = get();
    if (!nextCursor || loadingMore || load === "loading") return null;
    moreTicket += 1;
    set({ loadingMore: true, moreError: null });
    return moreTicket;
  },
  finishMore: (ticket, items, nextCursor) => {
    if (ticket !== moreTicket) return;
    // Items already on screen (a post or a refresh overlapped) are not repeated.
    set({
      items: mergeItems(
        get().items,
        items.filter((item) => !removedDuringLoad.has(item.id)),
      ),
      nextCursor,
      loadingMore: false,
    });
  },
  failMore: (ticket, message) => {
    if (ticket !== moreTicket) return;
    set({ loadingMore: false, moreError: message });
  },

  beginPost: () => {
    if (get().posting) return false;
    set({ posting: true, postError: null });
    return true;
  },
  finishPost: (item) => {
    if (get().load === "loading") postedDuringLoad.push(item);
    set({ items: mergeItems([item], get().items), posting: false, text: "", postError: null });
  },
  failPost: (message) => set({ posting: false, postError: message }),

  setBusy: (id, busy) => {
    const next = new Set(get().busyIds);
    if (busy) next.add(id);
    else next.delete(id);
    set({ busyIds: next });
  },
  markPrayed: (id, prayedCount) => {
    if (get().load === "loading") prayedDuringLoad.set(id, prayedCount);
    set({
      items: get().items.map((item) =>
        item.id === id ? { ...item, prayedByMe: true, prayedCount } : item,
      ),
      actionError: null,
    });
  },
  remove: (id) => {
    if (get().load === "loading") removedDuringLoad.add(id);
    set({ items: get().items.filter((item) => item.id !== id), actionError: null });
  },
  setActionError: (message) => set({ actionError: message }),
  reset: () => {
    loadTicket += 1;
    moreTicket += 1;
    resetLoadTracking();
    set({ ...initial, busyIds: new Set() });
  },
}));
