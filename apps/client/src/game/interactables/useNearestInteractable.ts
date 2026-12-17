import { useEffect } from "react";
import { isTypingTarget } from "../../settings/isTypingTarget";
import { useConnectionStore } from "../../stores/connectionStore";
import { useInteractionStore } from "../../stores/interactionStore";
import { usePlayerStore } from "../../stores/playerStore";
import { isInteractionOffered, onInteractionActionsChanged } from "../../ui/hud/interactionActions";
import { seatedFurnitureId } from "../../ui/hud/sitAction";
import { localPosition } from "../player/localPosition";
import { candidatesAt, pickInteractable } from "./pickInteractable";

/** How often the nearest interactable is chosen, in ms. 10 Hz is plenty and keeps it off `useFrame`. */
export const INTERACT_SELECT_INTERVAL_MS = 100;

/**
 * The one place that decides what the prompt offers. Every 100 ms it picks the nearest usable
 * interactable from `localPosition` and writes `interactionStore.targetId` only when it changes.
 * Nothing is offered while disconnected, while a text field has focus, or while a modal or the
 * emote wheel is open. While seated nothing is picked: the target is the pew or bench we sit in,
 * whose action is Stand (Spec 23).
 */
export function useNearestInteractable(): void {
  useEffect(() => {
    function tick() {
      const store = useInteractionStore.getState();
      const gated =
        useConnectionStore.getState().status !== "connected" ||
        store.blocked > 0 ||
        isTypingTarget(document.activeElement);
      if (gated) {
        store.setTarget(null);
        return;
      }
      const seated = seatedFurnitureId();
      if (seated) {
        store.setTarget(seated);
        return;
      }
      const picked = pickInteractable(
        localPosition.x,
        localPosition.z,
        candidatesAt(localPosition.x, localPosition.z),
        store.targetId,
        isInteractionOffered,
      );
      store.setTarget(picked ? picked.id : null);
    }

    const timer = window.setInterval(tick, INTERACT_SELECT_INTERVAL_MS);
    // Re-evaluate at once when an action is registered or its availability changes, and when the
    // connection or the blockers change, so the prompt never lingers for up to 100 ms.
    const stopActions = onInteractionActionsChanged(tick);
    const stopConnection = useConnectionStore.subscribe(tick);
    const stopBlockers = useInteractionStore.subscribe((state, previous) => {
      if (state.blocked !== previous.blocked) tick();
    });
    // Sitting down or standing up changes the target at once (Sit becomes Stand and back).
    const stopSeat = usePlayerStore.subscribe((state, previous) => {
      if (state.seatId !== previous.seatId) tick();
    });
    return () => {
      window.clearInterval(timer);
      stopActions();
      stopConnection();
      stopBlockers();
      stopSeat();
      useInteractionStore.getState().setTarget(null);
    };
  }, []);
}
