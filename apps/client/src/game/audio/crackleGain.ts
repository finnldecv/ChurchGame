import { CANDLE_CRACKLE_RADIUS } from "@church/shared";

/** Crackle gain at a distance to the nearest lit candle: `base x (1 - d / R)^2`, 0 from R on. */
export function crackleGain(
  distance: number,
  baseGain: number,
  radius = CANDLE_CRACKLE_RADIUS,
): number {
  if (!Number.isFinite(distance) || distance >= radius) return 0;
  const d = Math.max(0, distance);
  const k = 1 - d / radius;
  return baseGain * k * k;
}

/** Distance in m from (x, z) to the nearest candle position, or Infinity when there is none. */
export function nearestDistance(
  positions: Iterable<{ x: number; z: number }>,
  x: number,
  z: number,
): number {
  let best = Infinity;
  for (const p of positions) {
    const d = Math.hypot(p.x - x, p.z - z);
    if (d < best) best = d;
  }
  return best;
}
