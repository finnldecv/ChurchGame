import { PINCH_ZOOM_SPEED, TAP_MAX_MOVE_PX, TAP_MAX_MS } from "../../settings/touchSettings";
import { clampDistance } from "./cameraMath";

/** Distance between two pointers, in pixels. */
export function pointerSpan(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(bx - ax, by - ay);
}

/**
 * The new camera distance for a pinch. Fingers moving apart (a larger span) zoom in, so the
 * distance shrinks. Clamped to the camera range. Only the change in span counts, so starting or
 * ending a pinch never jumps.
 */
export function pinchDistance(
  current: number,
  previousSpan: number,
  nextSpan: number,
  speed: number = PINCH_ZOOM_SPEED,
): number {
  return clampDistance(current - (nextSpan - previousSpan) * speed);
}

/**
 * A touch is a tap (and walks there) when it is a single finger that barely moved and was short.
 * A drag or a two-finger gesture never is.
 */
export function isTap(
  movedPx: number,
  durationMs: number,
  multiTouch: boolean,
  maxMovePx: number = TAP_MAX_MOVE_PX,
  maxMs: number = TAP_MAX_MS,
): boolean {
  return !multiTouch && movedPx < maxMovePx && durationMs < maxMs;
}
