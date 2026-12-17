import { z } from "zod";

/**
 * The emotes a player can play. `sit` is not here: seats are server-assigned and belong to
 * Phase 4.
 */
export const EMOTES = ["wave", "bow", "pray", "kneel"] as const;

export type EmoteName = (typeof EMOTES)[number];

/** `timed` ends by itself; `held` stays until the player moves, toggles it off or picks another. */
export type EmoteMode = "timed" | "held";

export const EMOTE_MODE: Record<EmoteName, EmoteMode> = {
  wave: "timed",
  bow: "timed",
  pray: "held",
  kneel: "held",
};

/** How long each timed emote lasts, in seconds. Held emotes have no entry. */
export const EMOTE_DURATION_SECONDS: Readonly<Partial<Record<EmoteName, number>>> = {
  wave: 2.5,
  bow: 2.5,
};

export const emoteNameSchema = z.enum(EMOTES);

export function isEmoteName(value: unknown): value is EmoteName {
  return emoteNameSchema.safeParse(value).success;
}
