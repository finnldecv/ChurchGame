import { interactableById, type Interactable, type InteractableKind } from "@church/shared";
import { INTERACTION_VERBS } from "../../settings/interactionLabels";

/** What a kind does when used. Later specs register theirs (sit, candle, prayer wall, verse). */
export interface InteractionAction {
  /** May call a `net/` helper or open a store-driven modal. */
  run: (interactable: Interactable) => void;
  /** Lets a kind hide one instance, for example a taken candle slot. Default: always. */
  isAvailable?: (interactable: Interactable) => boolean;
  /** Lets a kind change its text. Default: the kind's verb in `interactionLabels.ts`. */
  verb?: (interactable: Interactable) => string;
}

const actions = new Map<InteractableKind, InteractionAction>();
const listeners = new Set<() => void>();

/** Tells the nearest-interactable timer to look again (a store an `isAvailable` reads changed). */
export function notifyInteractionActionsChanged(): void {
  for (const listener of listeners) listener();
}

/** Called when actions are registered or `notifyInteractionActionsChanged` runs. Returns an unsubscribe. */
export function onInteractionActionsChanged(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Registers (or replaces) the action of a kind. Returns a function that removes it again. */
export function registerInteractionAction(
  kind: InteractableKind,
  action: InteractionAction,
): () => void {
  actions.set(kind, action);
  notifyInteractionActionsChanged();
  return () => {
    // Only remove our own registration, not a later replacement.
    if (actions.get(kind) !== action) return;
    actions.delete(kind);
    notifyInteractionActionsChanged();
  };
}

/** True when the kind has an action and it says this instance can be used. No action: no prompt. */
export function isInteractionOffered(interactable: Interactable): boolean {
  const action = actions.get(interactable.kind);
  if (!action) return false;
  return action.isAvailable ? action.isAvailable(interactable) : true;
}

/** The text for the prompt and the button. */
export function interactionVerb(interactable: Interactable): string {
  return (
    actions.get(interactable.kind)?.verb?.(interactable) ?? INTERACTION_VERBS[interactable.kind]
  );
}

/** Runs the action for an interactable id. An unknown id, an unregistered kind or an unavailable instance do nothing. */
export function runInteraction(id: string): void {
  const interactable = interactableById(id);
  if (!interactable || !isInteractionOffered(interactable)) return;
  try {
    actions.get(interactable.kind)?.run(interactable);
  } catch (error) {
    // Log the ids and the error type only: never user text (code-standards, no user input in logs).
    console.error("Interaction failed", interactable.kind, interactable.id, errorName(error));
  }
}

function errorName(error: unknown): string {
  return error instanceof Error ? error.name : typeof error;
}
