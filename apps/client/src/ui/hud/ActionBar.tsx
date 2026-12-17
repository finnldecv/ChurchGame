import { Pointer } from "lucide-react";
import { interactableById } from "@church/shared";
import { INTERACT_IDLE_LABEL } from "../../settings/interactionLabels";
import { useInteractionStore } from "../../stores/interactionStore";
import { EmoteWheel } from "./EmoteWheel";
import { interactionVerb, runInteraction } from "./interactionActions";

/** The Interact button: the same verb and the same handler as the prompt and the `E` key. */
function InteractButton() {
  const targetId = useInteractionStore((state) => state.targetId);
  const target = targetId ? interactableById(targetId) : undefined;
  const label = target ? interactionVerb(target) : INTERACT_IDLE_LABEL;

  return (
    <button
      type="button"
      // Not `disabled`, like the Emote button: keyboard users should still find it.
      aria-disabled={!target}
      title={target ? label : "Walk up to something to use it"}
      onClick={() => {
        if (target) runInteraction(target.id);
      }}
      className={`bg-bg-hud text-text-inverse focus-visible:outline-border-focus pointer-events-auto flex h-11 min-h-11 items-center gap-2 rounded-full px-4 text-base font-semibold transition-colors duration-200 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 ${
        target
          ? "hover:bg-accent-primary hover:text-text-primary cursor-pointer"
          : "cursor-not-allowed opacity-60"
      }`}
    >
      <Pointer className="h-6 w-6 shrink-0" strokeWidth={2} aria-hidden="true" />
      {/* Narrow phones: keep the bar clear of the chat button; the prompt above has the full text. */}
      <span className="max-w-32 truncate sm:max-w-none">{label}</span>
    </button>
  );
}

/**
 * The bottom-center action bar. The container ignores pointer events so the world behind it
 * stays clickable; the buttons inside turn them back on. Emote and Interact for now: Sit/Stand
 * joins them with Spec 23. Beside the chat panel (640 to 1023 px) it steps right of the
 * panel instead of sitting on it; on a phone the chat is a 44 px button at the left edge.
 */
export function ActionBar() {
  return (
    <div className="pointer-events-none absolute bottom-3 left-1/2 z-10 flex -translate-x-1/2 gap-2 sm:max-lg:left-[352px] sm:max-lg:translate-x-0">
      <EmoteWheel />
      <InteractButton />
    </div>
  );
}
