import {
  MAX_SPEED_TOLERANCE,
  MOVE_MAX_ELAPSED_SECONDS,
  MOVE_MIN_ELAPSED_SECONDS,
  areaAt,
  isInsideWorld,
} from "@church/shared";

export interface Position {
  x: number;
  y: number;
  z: number;
}

export type MoveRejection = "too_soon" | "too_fast" | "out_of_bounds";

export type MoveValidation =
  { ok: true; position: Position } | { ok: false; reason: MoveRejection };

export interface MoveOptions {
  /** The client says it was teleported (respawn). Honoured only inside the courtyard. */
  teleport?: boolean;
}

/**
 * Pure check of one move against the last accepted position and the server-measured time since.
 *
 * - Messages closer together than `MOVE_MIN_ELAPSED_SECONDS` are `too_soon`: they are dropped
 *   without a correction, so a burst cannot add up to more than real time allows.
 * - Planar speed is limited to `MAX_SPEED_TOLERANCE`; a long gap counts as at most
 *   `MOVE_MAX_ELAPSED_SECONDS`, so "stall, then teleport" has a bounded reach.
 * - Position must stay inside the world. No wall collision is checked (plan §4.3).
 */
export function validateMove(
  previous: Position,
  next: Position,
  elapsedSeconds: number,
  options: MoveOptions = {},
): MoveValidation {
  if (!isInsideWorld(next.x, next.y, next.z)) return { ok: false, reason: "out_of_bounds" };

  if (options.teleport && areaAt(next.x, next.z) === "courtyard") {
    return { ok: true, position: next };
  }

  if (elapsedSeconds < MOVE_MIN_ELAPSED_SECONDS) return { ok: false, reason: "too_soon" };
  const elapsed = Math.min(elapsedSeconds, MOVE_MAX_ELAPSED_SECONDS);
  const distance = Math.hypot(next.x - previous.x, next.z - previous.z);
  if (distance > MAX_SPEED_TOLERANCE * elapsed) return { ok: false, reason: "too_fast" };
  return { ok: true, position: next };
}
