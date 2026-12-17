import type { InteractableKind } from "@church/shared";

/** Verb shown on the prompt and the Interact button, per kind. One place for this UI text. */
export const INTERACTION_VERBS: Record<InteractableKind, string> = {
  seatGroup: "Sit",
  candleSlot: "Light a candle",
  prayerWall: "Open the prayer wall",
  welcomeBoard: "Read the verse",
};

/** Button text while nothing is in range. */
export const INTERACT_IDLE_LABEL = "Interact";
