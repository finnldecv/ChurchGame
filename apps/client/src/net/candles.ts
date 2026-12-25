import { Callbacks, type Room } from "@colyseus/sdk";
import { candleStyleFor } from "@church/shared";
import { z } from "zod";
import { useCandleStore, type ClientCandle } from "../stores/candleStore";

// Mirrors `state.candles` into `candleStore` with add and remove events (never polling, never
// per frame). The server's data is checked here before it reaches a store.

const candleSchema = z.object({
  id: z.string(),
  slotId: z.string(),
  ownerName: z.string(),
  ownerKey: z.string(),
  intention: z.string(),
  // An unknown style (a newer server) or none (an older one) is drawn as the classic candle.
  styleId: z
    .unknown()
    .optional()
    .transform((id): string => candleStyleFor(id).id),
  expiresAt: z.number().finite(),
});

/** A state candle as a plain `ClientCandle`, or null if it is malformed. */
export function readCandle(value: unknown): ClientCandle | null {
  const parsed = candleSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

let stopMirror: (() => void) | undefined;

/** Starts mirroring this room's candles. Safe to call again: the previous mirror stops first. */
export function startCandleMirror(room: Room): void {
  stopCandleMirror();
  const callbacks = Callbacks.get(room);
  const stopAdd = callbacks.onAdd(
    "candles" as never,
    ((candle: unknown) => {
      const read = readCandle(candle);
      if (read) useCandleStore.getState().set(read);
    }) as never,
    true,
  );
  const stopRemove = callbacks.onRemove(
    "candles" as never,
    ((candle: unknown, slotId: string) => {
      const id = (candle as { id?: unknown } | undefined)?.id;
      if (typeof id === "string") useCandleStore.getState().remove(slotId, id);
    }) as never,
  );
  stopMirror = () => {
    stopAdd();
    stopRemove();
  };
}

export function stopCandleMirror(): void {
  stopMirror?.();
  stopMirror = undefined;
  useCandleStore.getState().clear();
}
