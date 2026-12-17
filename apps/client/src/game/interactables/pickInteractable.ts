import {
  INTERACTABLES,
  WORLD_AREAS,
  areaAt,
  distanceToInteractable,
  type AreaId,
  type Interactable,
} from "@church/shared";

/** The current target is replaced only by one at least this much closer (m). */
export const SWITCH_MARGIN = 0.3;
/** The current target is kept until it is out of reach by more than this (m). */
export const RELEASE_MARGIN = 0.2;

/**
 * The interactable to offer from this position: the nearest one inside its own reach (ties go to
 * the smaller id). The current target is kept until another is at least `SWITCH_MARGIN` closer,
 * or the current one is out of reach by more than `RELEASE_MARGIN`, so the prompt does not flicker
 * on the edge of a range. `isOffered` hides an instance (no action, or not available).
 * Allocates nothing: it runs ten times a second.
 */
export function pickInteractable(
  x: number,
  z: number,
  list: readonly Interactable[],
  currentId: string | null,
  isOffered?: (item: Interactable) => boolean,
): Interactable | null {
  let best: Interactable | null = null;
  let bestDistance = Infinity;
  let current: Interactable | null = null;
  let currentDistance = Infinity;
  for (let i = 0; i < list.length; i++) {
    const item = list[i]!;
    if (isOffered && !isOffered(item)) continue;
    const distance = distanceToInteractable(x, z, item);
    if (item.id === currentId) {
      current = item;
      currentDistance = distance;
    }
    if (distance > item.reach) continue;
    if (distance < bestDistance || (distance === bestDistance && best && item.id < best.id)) {
      best = item;
      bestDistance = distance;
    }
  }
  if (current && currentDistance <= current.reach + RELEASE_MARGIN) {
    // Keep the current one unless a different target is clearly closer.
    if (!best || best === current || bestDistance > currentDistance - SWITCH_MARGIN) return current;
  }
  return best;
}

// --- Per-area candidate lists (Spec 22 "Spatial index"): the area's own entries plus its neighbours. ---

const NEIGHBOURS: Record<AreaId, readonly AreaId[]> = {
  courtyard: ["nave", "garden"],
  nave: ["courtyard", "chapel"],
  chapel: ["nave"],
  garden: ["courtyard"],
};

const NO_CANDIDATES: readonly Interactable[] = [];

const BY_AREA = new Map<AreaId, readonly Interactable[]>(
  (Object.keys(WORLD_AREAS) as AreaId[]).map((area) => {
    const areas = new Set<AreaId>([area, ...NEIGHBOURS[area]]);
    return [area, INTERACTABLES.filter((item) => areas.has(item.area))];
  }),
);

/** The entries worth checking from this position. A shared list per area: nothing is allocated. */
export function candidatesAt(x: number, z: number): readonly Interactable[] {
  const area = areaAt(x, z);
  return (area && BY_AREA.get(area)) || NO_CANDIDATES;
}
