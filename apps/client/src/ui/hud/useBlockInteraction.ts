import { useEffect } from "react";
import { useInteractionStore } from "../../stores/interactionStore";

/**
 * While `active` is true, no interaction is offered (a modal or the emote wheel is open). Counted,
 * so two overlapping blockers do not release each other.
 */
export function useBlockInteraction(active: boolean): void {
  useEffect(() => {
    if (!active) return;
    useInteractionStore.getState().block();
    return () => useInteractionStore.getState().unblock();
  }, [active]);
}
