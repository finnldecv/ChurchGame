import type { AnimationName } from "@church/shared";

/** Horizontal speed (m/s) below which the player counts as standing still. */
export const IDLE_SPEED_EPSILON = 0.1;

export function deriveAnimation(horizontalSpeed: number, wantsRun: boolean): AnimationName {
  if (horizontalSpeed < IDLE_SPEED_EPSILON) return "idle";
  return wantsRun ? "run" : "walk";
}
