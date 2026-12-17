import { useSyncExternalStore } from "react";
import { interactableById } from "@church/shared";
import { INTERACT_KEY } from "../../settings/inputBindings";
import { useInteractionStore } from "../../stores/interactionStore";
import { usePlayerStore } from "../../stores/playerStore";
import { interactionVerb, runInteraction } from "./interactionActions";

const COARSE_POINTER = "(pointer: coarse)";

function subscribeToPointer(onChange: () => void): () => void {
  const query = window.matchMedia(COARSE_POINTER);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}
const isTouch = () => window.matchMedia(COARSE_POINTER).matches;

/** "E" for `KeyE`: the key cap shows the letter. */
const KEY_LABEL = INTERACT_KEY.replace(/^Key/, "");

/**
 * The contextual prompt, center-bottom above the action bar: a key cap and the verb ("E  Sit"),
 * or just the verb on touch. A button, so a click or tap runs the action like the key does.
 * `role="status"` announces the label when it appears.
 */
export function InteractionPrompt() {
  const targetId = useInteractionStore((state) => state.targetId);
  // The verb of a pew is Sit or Stand: read again when the seat changes, not only the target.
  usePlayerStore((state) => state.seatId);
  const touch = useSyncExternalStore(subscribeToPointer, isTouch, () => false);
  const target = targetId ? interactableById(targetId) : undefined;

  return (
    // Beside the chat panel (640 to 1023 px) the action bar steps right of the panel; so does this.
    <div
      role="status"
      className="pointer-events-none absolute bottom-[68px] left-1/2 z-10 flex max-w-[calc(100%-1.5rem)] -translate-x-1/2 justify-center sm:max-lg:left-[352px] sm:max-lg:translate-x-0"
    >
      {target && (
        <button
          type="button"
          onClick={() => runInteraction(target.id)}
          className="bg-bg-hud text-text-inverse hover:bg-accent-primary hover:text-text-primary focus-visible:outline-border-focus pointer-events-auto flex h-11 min-h-11 max-w-full cursor-pointer items-center gap-2 rounded-full px-4 text-base font-semibold transition-colors duration-200 ease-out focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          {!touch && (
            <kbd
              aria-hidden="true"
              className="bg-bg-surface text-text-primary rounded-lg px-2 font-sans text-sm font-bold"
            >
              {KEY_LABEL}
            </kbd>
          )}
          <span className="truncate">{interactionVerb(target)}</span>
        </button>
      )}
    </div>
  );
}
