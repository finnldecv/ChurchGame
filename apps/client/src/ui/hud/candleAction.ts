import { useEffect } from "react";
import { useBlockListStore } from "../../stores/blockListStore";
import { readableIntention, useCandleStore } from "../../stores/candleStore";
import { CANDLE_READ_VERB, INTERACTION_VERBS } from "../../settings/interactionLabels";
import { notifyInteractionActionsChanged, registerInteractionAction } from "./interactionActions";

/** Owner keys this player muted or blocked: their candles burn, but their text is not shown. */
function hiddenOwnerKeys(): ReadonlySet<string> {
  return new Set(useBlockListStore.getState().entries.map((entry) => entry.key));
}

/** The text the player may read at a slot, or "" (no candle, a private one, or a hidden owner). */
export function readableAt(slotId: string): string {
  return readableIntention(useCandleStore.getState().candles.get(slotId), hiddenOwnerKeys());
}

/**
 * Registers the candle slot action. A free slot offers "Light a candle" and opens the modal. A
 * taken slot with a public intention the player may read offers "Read the intention" and opens the
 * card. A taken slot with nothing to read offers nothing.
 */
export function registerCandleAction(): () => void {
  return registerInteractionAction("candleSlot", {
    isAvailable: (slot) =>
      !useCandleStore.getState().candles.has(slot.id) || readableAt(slot.id) !== "",
    verb: (slot) =>
      useCandleStore.getState().candles.has(slot.id)
        ? CANDLE_READ_VERB
        : INTERACTION_VERBS.candleSlot,
    run: (slot) => {
      const store = useCandleStore.getState();
      if (store.candles.has(slot.id)) store.openRead(slot.id);
      else store.openLight(slot.id);
    },
  });
}

/** Mounted once in `App`. Re-evaluates the prompt when a candle appears or goes out, or the block list changes. */
export function useCandleAction(): void {
  useEffect(() => {
    const stopAction = registerCandleAction();
    const stopCandles = useCandleStore.subscribe((state, previous) => {
      if (state.candles !== previous.candles) notifyInteractionActionsChanged();
    });
    const stopBlocks = useBlockListStore.subscribe((state, previous) => {
      if (state.entries !== previous.entries) notifyInteractionActionsChanged();
    });
    return () => {
      stopAction();
      stopCandles();
      stopBlocks();
    };
  }, []);
}
