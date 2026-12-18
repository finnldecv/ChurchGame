import { candleSlotNumber } from "@church/shared";
import { useEffect } from "react";
import { useCandleStore } from "../../stores/candleStore";
import { useBlockListStore } from "../../stores/blockListStore";
import { Button } from "../components/Button";
import { Modal } from "../components/Modal";
import { candleSlotLabel } from "./candleText";

/**
 * A small card with a public candle intention: who lit it and what they wrote, as text only. It
 * closes by itself when the candle goes out, and shows nothing for a muted or blocked owner.
 */
export function CandleReadCard() {
  const slotId = useCandleStore((state) => state.readSlotId);
  const candle = useCandleStore((state) => (slotId ? state.candles.get(slotId) : undefined));
  const hidden = useBlockListStore((state) =>
    candle ? state.entries.some((entry) => entry.key === candle.ownerKey) : false,
  );
  const text = candle && !hidden ? candle.intention : "";
  const open = slotId !== null && text !== "";

  // The candle went out or its owner was muted: forget the slot, so a later candle does not pop the card up.
  useEffect(() => {
    if (slotId !== null && text === "") useCandleStore.getState().close();
  }, [slotId, text]);

  return (
    <Modal
      open={open}
      onOpenChange={(next) => {
        if (!next) useCandleStore.getState().close();
      }}
      title={candleSlotLabel(slotId ? candleSlotNumber(slotId) : 0)}
      description="The intention someone chose to share with this candle."
    >
      {candle && (
        <div className="flex flex-col gap-4">
          <p className="text-text-muted text-sm">Lit by {candle.ownerName}</p>
          {/* Plain text in a text node: React escapes it, so it is never HTML. */}
          <p className="text-base break-words whitespace-pre-wrap">{text}</p>
          <div className="flex justify-end">
            <Button variant="secondary" onClick={() => useCandleStore.getState().close()}>
              Close
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
