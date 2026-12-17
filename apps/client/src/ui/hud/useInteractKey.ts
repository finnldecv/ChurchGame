import { useEffect } from "react";
import { INTERACT_KEY } from "../../settings/inputBindings";
import { isTypingTarget } from "../../settings/isTypingTarget";
import { useInteractionStore } from "../../stores/interactionStore";
import { runInteraction } from "./interactionActions";

/** Runs the current target when `E` is pressed. The same path as the prompt and the button. */
export function useInteractKey(): void {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.code !== INTERACT_KEY) return;
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      if (isTypingTarget(document.activeElement)) return;
      const { targetId, blocked } = useInteractionStore.getState();
      if (!targetId || blocked > 0) return;
      event.preventDefault();
      runInteraction(targetId);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}
