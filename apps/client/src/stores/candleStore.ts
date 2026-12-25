import type { CandleResult } from "@church/shared";
import { create } from "zustand";

/** How long the modal waits for the server's answer before it treats the stand as unavailable. */
export const CANDLE_REPLY_TIMEOUT_MS = 10_000;

/** A burning candle as the server mirrors it. The intention is the public one, or "". */
export interface ClientCandle {
  id: string;
  slotId: string;
  ownerName: string;
  /** The owner's userKey, to hide the text of a muted or blocked owner. */
  ownerKey: string;
  intention: string;
  /** A candle style id this version knows. */
  styleId: string;
  /** Ms since the epoch (server clock). */
  expiresAt: number;
}

interface CandleState {
  /** Burning candles by slot id. Written only from `net/` events (add, remove), never per frame. */
  candles: ReadonlyMap<string, ClientCandle>;
  /** The slot the light-a-candle modal is open for, or null. */
  lightSlotId: string | null;
  /** The slot whose intention card is open, or null. */
  readSlotId: string | null;
  /** True between "Light the candle" and the server's answer. */
  pending: boolean;
  /** The last answer. Cleared on open and on a new send. */
  result: CandleResult | null;
  set: (candle: ClientCandle) => void;
  /** Removes the slot's candle, but only if it is still the candle `id` (an add may have replaced it). */
  remove: (slotId: string, id: string) => void;
  clear: () => void;
  openLight: (slotId: string) => void;
  openRead: (slotId: string) => void;
  close: () => void;
  setPending: (pending: boolean) => void;
  receive: (result: CandleResult) => void;
  /** Gives up waiting: the same message as "unavailable". */
  fail: () => void;
}

export const useCandleStore = create<CandleState>((set, get) => ({
  candles: new Map(),
  lightSlotId: null,
  readSlotId: null,
  pending: false,
  result: null,
  set: (candle) => {
    const next = new Map(get().candles);
    next.set(candle.slotId, candle);
    set({ candles: next });
  },
  remove: (slotId, id) => {
    const current = get().candles.get(slotId);
    if (!current || current.id !== id) return;
    const next = new Map(get().candles);
    next.delete(slotId);
    set({ candles: next });
  },
  clear: () =>
    set({ candles: new Map(), lightSlotId: null, readSlotId: null, pending: false, result: null }),
  openLight: (slotId) =>
    set({ lightSlotId: slotId, readSlotId: null, pending: false, result: null }),
  openRead: (slotId) => set({ readSlotId: slotId, lightSlotId: null }),
  close: () => set({ lightSlotId: null, readSlotId: null, pending: false, result: null }),
  setPending: (pending) => set({ pending, result: pending ? null : get().result }),
  // An answer nobody is waiting for (the modal was closed) is ignored.
  receive: (result) => {
    if (!get().pending) return;
    set({ pending: false, result });
  },
  fail: () => {
    if (!get().pending) return;
    set({ pending: false, result: { ok: false, reason: "unavailable" } });
  },
}));

/**
 * The text a player may read for a candle: the public intention, unless its owner is muted or
 * blocked by this player (the candle still burns). "" when there is nothing to read.
 */
export function readableIntention(
  candle: ClientCandle | undefined,
  hiddenOwnerKeys: ReadonlySet<string>,
): string {
  if (!candle || candle.intention === "") return "";
  return hiddenOwnerKeys.has(candle.ownerKey) ? "" : candle.intention;
}
