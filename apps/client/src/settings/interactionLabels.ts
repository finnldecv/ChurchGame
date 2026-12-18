import type { InteractableKind, SitRejectionReason } from "@church/shared";

/** Verb shown on the prompt and the Interact button, per kind. One place for this UI text. */
export const INTERACTION_VERBS: Record<InteractableKind, string> = {
  seatGroup: "Sit", // while seated, `ui/hud/sitAction.ts` says "Stand" instead
  candleSlot: "Light a candle",
  prayerWall: "Open the prayer wall",
  welcomeBoard: "Read the verse",
};

/** The verb of a taken candle slot whose public intention can be read. */
export const CANDLE_READ_VERB = "Read the intention";

/** Button text while nothing is in range. */
export const INTERACT_IDLE_LABEL = "Interact";

/** The verb for Stand, shown while seated (the prompt, the Interact button and the `E` key). */
export const STAND_LABEL = "Stand";

/** One friendly line per refusal the server can give for `sit` (a fixed vocabulary, no server text). */
export const SIT_REJECTED_MESSAGES: Record<SitRejectionReason, string> = {
  full: "That seat row is full.",
  too_far: "Walk a little closer to sit.",
  unknown: "You cannot sit there.",
  already_seated: "You are already sitting.",
};
