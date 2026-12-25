import { MAX_PLAYER_Y, MIN_PLAYER_Y } from "./constants";
import { PLAYER_RADIUS } from "./movement";

// World layout on the XZ plane, in meters (1 unit = 1 m). North is -Z.
// Initial sizes are tuned by walking; the server reuses them in Phase 2.

export interface Rect {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export const WORLD_AREAS = {
  courtyard: { minX: -15, maxX: 15, minZ: -15, maxZ: 15 },
  nave: { minX: -10, maxX: 10, minZ: -55, maxZ: -15 },
  chapel: { minX: 10, maxX: 22, minZ: -40, maxZ: -28 },
  garden: { minX: -20, maxX: 20, minZ: 15, maxZ: 45 },
} as const satisfies Record<string, Rect>;

export type AreaId = keyof typeof WORLD_AREAS;

export const SPAWN_POINT = { x: 0, y: 0, z: 0 } as const;

const BOUNDS_MARGIN = 5;

const AREA_IDS = Object.keys(WORLD_AREAS) as AreaId[];
const areaRects: Rect[] = AREA_IDS.map((id) => WORLD_AREAS[id]);

// Outer rectangle of all areas plus a margin, derived so it cannot drift.
export const WORLD_BOUNDS: Rect = {
  minX: Math.min(...areaRects.map((a) => a.minX)) - BOUNDS_MARGIN,
  maxX: Math.max(...areaRects.map((a) => a.maxX)) + BOUNDS_MARGIN,
  minZ: Math.min(...areaRects.map((a) => a.minZ)) - BOUNDS_MARGIN,
  maxZ: Math.max(...areaRects.map((a) => a.maxZ)) + BOUNDS_MARGIN,
};

/**
 * Whether a feet position is inside the world: `WORLD_BOUNDS` on x/z and the allowed height
 * range on y. The server rejects anything else; the client never sends it.
 */
export function isInsideWorld(x: number, y: number, z: number): boolean {
  return (
    x >= WORLD_BOUNDS.minX &&
    x <= WORLD_BOUNDS.maxX &&
    z >= WORLD_BOUNDS.minZ &&
    z <= WORLD_BOUNDS.maxZ &&
    y >= SPAWN_POINT.y + MIN_PLAYER_Y &&
    y <= SPAWN_POINT.y + MAX_PLAYER_Y
  );
}

/** Area containing the point, or null. Edges belong to the first matching area. */
export function areaAt(x: number, z: number): AreaId | null {
  for (const id of AREA_IDS) {
    const a: Rect = WORLD_AREAS[id];
    if (x >= a.minX && x <= a.maxX && z >= a.minZ && z <= a.maxZ) return id;
  }
  return null;
}

const SPAWN_SPACING = PLAYER_RADIUS * 3;
// Keep spawns away from the courtyard walls.
const SPAWN_EDGE_MARGIN = 1;

/** Spawn slots: SPAWN_POINT, then rings of growing radius, all inside the courtyard. */
function buildSpawnSlots(): { x: number; z: number }[] {
  const c = WORLD_AREAS.courtyard;
  const maxRadius =
    Math.min(
      c.maxX - SPAWN_POINT.x,
      SPAWN_POINT.x - c.minX,
      c.maxZ - SPAWN_POINT.z,
      SPAWN_POINT.z - c.minZ,
    ) - SPAWN_EDGE_MARGIN;
  const slots: { x: number; z: number }[] = [{ x: SPAWN_POINT.x, z: SPAWN_POINT.z }];
  // Slightly more than the minimum spacing so rounding never breaks it.
  const step = SPAWN_SPACING * 1.05;
  for (let r = step; r <= maxRadius; r += step) {
    const count = Math.floor((2 * Math.PI * r) / step);
    for (let i = 0; i < count; i++) {
      const a = (2 * Math.PI * i) / count;
      slots.push({ x: SPAWN_POINT.x + r * Math.cos(a), z: SPAWN_POINT.z + r * Math.sin(a) });
    }
  }
  return slots;
}

const SPAWN_SLOTS = buildSpawnSlots();

/** Position for the player with this index. Indexes past the last slot wrap around. */
export function spawnPositionFor(index: number): { x: number; y: number; z: number } {
  const i = ((Math.trunc(index) % SPAWN_SLOTS.length) + SPAWN_SLOTS.length) % SPAWN_SLOTS.length;
  const slot = SPAWN_SLOTS[i]!;
  return { x: slot.x, y: SPAWN_POINT.y, z: slot.z };
}

/**
 * The first spawn slot with nobody closer than two body radii (planar), so a joiner does not
 * appear inside another player. When every slot is taken, the one whose nearest player is
 * farthest away, so a join never fails because of spawning.
 */
export function freeSpawnPosition(occupied: readonly { x: number; z: number }[]): {
  x: number;
  y: number;
  z: number;
} {
  let best = 0;
  let bestGap = -1;
  for (const [index, slot] of SPAWN_SLOTS.entries()) {
    const gap = Math.min(...occupied.map((p) => Math.hypot(p.x - slot.x, p.z - slot.z)));
    if (gap >= 2 * PLAYER_RADIUS) return spawnPositionFor(index);
    if (gap > bestGap) {
      best = index;
      bestGap = gap;
    }
  }
  return spawnPositionFor(best);
}
