import { WORLD_AREAS, type Rect } from "@church/shared";

// Door centers are derived from the shared layout so they always line up with
// the areas they connect.
const mid = (aMin: number, aMax: number, bMin: number, bMax: number) =>
  (Math.max(aMin, bMin) + Math.min(aMax, bMax)) / 2;

const overlapX = (a: Rect, b: Rect) => mid(a.minX, a.maxX, b.minX, b.maxX);
const overlapZ = (a: Rect, b: Rect) => mid(a.minZ, a.maxZ, b.minZ, b.maxZ);

const { courtyard, nave, chapel, garden } = WORLD_AREAS;

/** Door center along the shared wall: x for east-west walls, z for north-south walls. */
export const DOOR_COURTYARD_NAVE_X = overlapX(courtyard, nave);
export const DOOR_NAVE_CHAPEL_Z = overlapZ(nave, chapel);
export const DOOR_COURTYARD_GARDEN_X = overlapX(courtyard, garden);
