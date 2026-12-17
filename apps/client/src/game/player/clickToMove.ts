// Pure helpers for click-to-move. Distances in meters, times in seconds.

/** The walk ends when the player is this close to the target. */
export const ARRIVAL_RADIUS = 0.25;
/** Progress is checked over windows of this length. */
export const STUCK_CHECK_SECONDS = 0.6;
/** Closing less than this distance to the target over a window counts as blocked. */
export const STUCK_MIN_DISTANCE = 0.5;

export interface PlanarPoint {
  x: number;
  z: number;
}

export interface DirectionResult {
  /** Normalized direction on the ground plane. Zero when already on target. */
  x: number;
  z: number;
  distance: number;
}

/** Writes the result into `out` so the per-frame caller allocates nothing. */
export function directionToTarget(
  position: PlanarPoint,
  target: PlanarPoint,
  out: DirectionResult,
): DirectionResult {
  const dx = target.x - position.x;
  const dz = target.z - position.z;
  const distance = Math.hypot(dx, dz);
  out.distance = distance;
  out.x = distance > 0 ? dx / distance : 0;
  out.z = distance > 0 ? dz / distance : 0;
  return out;
}

export function hasArrived(remainingDistance: number): boolean {
  return remainingDistance <= ARRIVAL_RADIUS;
}

/** True once a full window has passed with too little progress toward the target. */
export function isStuck(movedDistance: number, elapsed: number): boolean {
  return elapsed >= STUCK_CHECK_SECONDS && movedDistance < STUCK_MIN_DISTANCE;
}
