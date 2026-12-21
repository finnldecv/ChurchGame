import { PersonStanding, Pointer } from "lucide-react";
import { interactableById } from "@church/shared";
import { sendStand } from "../../net/seatSender";
import { INTERACT_IDLE_LABEL, STAND_LABEL } from "../../settings/interactionLabels";
import { useConnectionStore } from "../../stores/connectionStore";
import { useInteractionStore } from "../../stores/interactionStore";
import { usePlayerStore } from "../../stores/playerStore";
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
      data-focus-fallback="interact"
      // Not `disabled`, like the Emote button: keyboard users should still find it.
      aria-disabled={!target}
      title={target ? label : "Walk up to something to use it"}
      onClick={() => {
        if (target) runInteraction(target.id);
      }}
      className={`bg-bg-hud text-text-inverse focus-visible:outline-border-focus pointer-events-auto flex h-11 min-h-11 items-center gap-2 rounded-full px-4 text-base font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${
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
 * The Stand button, shown instead of Interact while seated. The same request as `E` and the
 * prompt: the server puts us at the exit point in front of the seat.
 */
function StandButton() {
  const connected = useConnectionStore((state) => state.status === "connected");
  return (
    <button
      type="button"
      data-focus-fallback="interact"
      aria-disabled={!connected}
      title="Stand up"
      onClick={() => {
        if (connected) sendStand();
      }}
      className={`bg-bg-hud text-text-inverse focus-visible:outline-border-focus pointer-events-auto flex h-11 min-h-11 items-center gap-2 rounded-full px-4 text-base font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${
        connected
          ? "hover:bg-accent-primary hover:text-text-primary cursor-pointer"
          : "cursor-not-allowed opacity-60"
      }`}
    >
      <PersonStanding className="h-6 w-6 shrink-0" strokeWidth={2} aria-hidden="true" />
      {STAND_LABEL}
    </button>
  );
}

/**
 * The bottom-center action bar. The container ignores pointer events so the world behind it
 * stays clickable; the buttons inside turn them back on. Emote, then Interact, which becomes
 * Stand while seated (Emote is disabled then). In a short landscape window (under 480 px tall) it moves to the right edge, clear of the joystick zone (left) and the chat button. Beside the chat panel (640 to 1023 px) it steps right of the
 * panel instead of sitting on it; on a phone the chat is a 44 px button at the left edge.
 */
export function ActionBar() {
  const seated = usePlayerStore((state) => state.seatId !== "");
  return (
    <div className="pointer-events-none absolute bottom-[calc(0.75rem+var(--safe-bottom))] left-1/2 z-(--z-hud) flex -translate-x-1/2 gap-2 sm:max-lg:left-[352px] sm:max-lg:translate-x-0 short:right-[calc(0.75rem+var(--safe-right))] short:left-auto! short:translate-x-0!">
      <EmoteWheel />
      {seated ? <StandButton /> : <InteractButton />}
    </div>
  );
}
