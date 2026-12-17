import {
  CAMERA_COLLISION_MIN_DISTANCE,
  CAMERA_MAX_DISTANCE,
  CAMERA_MAX_PITCH,
  CAMERA_MIN_DISTANCE,
  CAMERA_MIN_PITCH,
} from "../../settings/cameraSettings";

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function clampPitch(pitch: number): number {
  return clamp(pitch, CAMERA_MIN_PITCH, CAMERA_MAX_PITCH);
}

export function clampDistance(distance: number): number {
  return clamp(distance, CAMERA_MIN_DISTANCE, CAMERA_MAX_DISTANCE);
}

/**
 * Distance the camera may use along its ray. With no hit it is the desired
 * distance; with a hit it stops `offset` short of the obstacle, but never
 * closer than `minDistance` and never farther than desired.
 */
export function resolveCollisionDistance(
  desired: number,
  hitDistance: number | null,
  offset: number,
  minDistance: number = CAMERA_COLLISION_MIN_DISTANCE,
): number {
  if (hitDistance === null) return desired;
  return Math.min(desired, Math.max(minDistance, hitDistance - offset));
}
