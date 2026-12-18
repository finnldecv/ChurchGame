import { WORLD_AREAS, areaAt, type AreaId } from "@church/shared";

/** The player must be this far (m) inside a new area before the music changes to it. */
export const AREA_SWITCH_MARGIN = 1;

function depthInside(area: AreaId, x: number, z: number): number {
  const a = WORLD_AREAS[area];
  return Math.min(x - a.minX, a.maxX - x, z - a.minZ, a.maxZ - z);
}

/**
 * The area whose music should play. Outside every area (the margin) the current one continues.
 * Entering a different area needs `AREA_SWITCH_MARGIN` m inside it, so standing in a doorway,
 * where areas touch, does not toggle the music back and forth.
 */
export function musicArea(current: AreaId | null, x: number, z: number): AreaId | null {
  const here = areaAt(x, z);
  if (here === null || here === current) return current;
  if (current === null) return here;
  return depthInside(here, x, z) >= AREA_SWITCH_MARGIN ? here : current;
}
