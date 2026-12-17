import {
  EMOTE_CANCEL_DISTANCE,
  EMOTE_MODE,
  isEmoteName,
  type AnimationName,
  type EmoteName,
} from "@church/shared";

/** What the room does after an `emote` message. */
export interface EmoteChange {
  /** The new value of `Player.emote` ("" clears it). */
  emote: EmoteName | "";
  /** True when the state, the start pose and the timer must be (re)written. False: nothing changes. */
  changed: boolean;
}

/**
 * The next emote state for a request. Pure.
 * - Nothing running: the request starts.
 * - The same held emote again: toggle it off.
 * - The same timed emote again: it is already running, leave it (and its timer) alone.
 * - A different emote: it replaces the running one.
 */
export function nextEmote(current: string, requested: EmoteName): EmoteChange {
  const running = isEmoteName(current) ? current : "";
  if (running === requested) {
    if (EMOTE_MODE[requested] === "held") return { emote: "", changed: true };
    return { emote: running, changed: false };
  }
  return { emote: requested, changed: true };
}

/** A point in the world. */
export interface Point {
  x: number;
  y: number;
  z: number;
}

/**
 * Whether an accepted move ends the running emote: the player is `anim` other than idle, or is
 * at least `distance` from where the emote started. Below that, physics settling and tiny
 * corrections do not cancel a pose. Rejected moves never reach this.
 */
export function shouldCancelOnMove(
  origin: Point,
  accepted: Point,
  anim: AnimationName,
  distance: number = EMOTE_CANCEL_DISTANCE,
): boolean {
  if (anim !== "idle") return true;
  return (
    Math.hypot(accepted.x - origin.x, accepted.y - origin.y, accepted.z - origin.z) >= distance
  );
}
