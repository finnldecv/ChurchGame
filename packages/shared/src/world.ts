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

/** Area containing the point, or null. Edges belong to the first matching area. */
export function areaAt(x: number, z: number): AreaId | null {
  for (const id of AREA_IDS) {
    const a: Rect = WORLD_AREAS[id];
    if (x >= a.minX && x <= a.maxX && z >= a.minZ && z <= a.maxZ) return id;
  }
  return null;
}
