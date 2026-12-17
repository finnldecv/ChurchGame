import { useEffect } from "react";
import { seatById } from "@church/shared";
import { sendSit, sendStand } from "../../net/seatSender";
import { STAND_LABEL } from "../../settings/interactionLabels";
import { usePlayerStore } from "../../stores/playerStore";
import { registerInteractionAction } from "./interactionActions";

/**
 * The id of the pew or bench we sit in, or null when standing. While seated, the interaction
 * target is this furniture and its action is Stand (`useNearestInteractable` sets it).
 */
export function seatedFurnitureId(
  seatId: string = usePlayerStore.getState().seatId,
): string | null {
  return seatById(seatId)?.furnitureId ?? null;
}

/**
 * Registers the action of pews and benches: Sit when standing, Stand when seated. Both only ask
 * the server; the avatar changes when its state arrives.
 */
export function registerSitAction(): () => void {
  return registerInteractionAction("seatGroup", {
    run: (interactable) => {
      if (seatedFurnitureId() !== null) sendStand();
      else sendSit(interactable.id);
    },
    verb: () => (seatedFurnitureId() !== null ? STAND_LABEL : "Sit"),
  });
}

/** Mounted once in `App`. */
export function useSitAction(): void {
  useEffect(() => registerSitAction(), []);
}
