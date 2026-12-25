import { describe, expect, it } from "vitest";
import { MAX_PLAYERS_PER_ROOM } from "./constants";
import { PLAYER_RADIUS } from "./movement";
import {
  SPAWN_POINT,
  WORLD_AREAS,
  WORLD_BOUNDS,
  areaAt,
  freeSpawnPosition,
  isInsideWorld,
  spawnPositionFor,
  type AreaId,
} from "./world";

const ids = Object.keys(WORLD_AREAS) as AreaId[];

describe("world layout", () => {
  it("spawns inside the courtyard", () => {
    expect(areaAt(SPAWN_POINT.x, SPAWN_POINT.z)).toBe("courtyard");
  });

  it("has well-formed rectangles", () => {
    for (const id of ids) {
      const a = WORLD_AREAS[id];
      expect(a.minX).toBeLessThan(a.maxX);
      expect(a.minZ).toBeLessThan(a.maxZ);
    }
  });

  it("has no overlapping areas (shared edges are allowed)", () => {
    for (const a of ids) {
      for (const b of ids) {
        if (a >= b) continue;
        const ra = WORLD_AREAS[a];
        const rb = WORLD_AREAS[b];
        const overlapX = Math.min(ra.maxX, rb.maxX) - Math.max(ra.minX, rb.minX);
        const overlapZ = Math.min(ra.maxZ, rb.maxZ) - Math.max(ra.minZ, rb.minZ);
        expect(overlapX <= 0 || overlapZ <= 0, `${a} overlaps ${b}`).toBe(true);
      }
    }
  });

  it("keeps every area inside the world bounds", () => {
    for (const id of ids) {
      const a = WORLD_AREAS[id];
      expect(a.minX).toBeGreaterThanOrEqual(WORLD_BOUNDS.minX);
      expect(a.maxX).toBeLessThanOrEqual(WORLD_BOUNDS.maxX);
      expect(a.minZ).toBeGreaterThanOrEqual(WORLD_BOUNDS.minZ);
      expect(a.maxZ).toBeLessThanOrEqual(WORLD_BOUNDS.maxZ);
    }
  });

  it("finds the area containing a point", () => {
    for (const id of ids) {
      const a = WORLD_AREAS[id];
      expect(areaAt((a.minX + a.maxX) / 2, (a.minZ + a.maxZ) / 2)).toBe(id);
    }
  });

  it("returns null outside every area", () => {
    expect(areaAt(WORLD_BOUNDS.maxX + 1, 0)).toBeNull();
    expect(areaAt(WORLD_BOUNDS.minX, WORLD_BOUNDS.minZ)).toBeNull();
  });
});

describe("spawnPositionFor", () => {
  const c = WORLD_AREAS.courtyard;
  const inCourtyard = (p: { x: number; z: number }) =>
    p.x >= c.minX && p.x <= c.maxX && p.z >= c.minZ && p.z <= c.maxZ;

  it("puts the first player on the spawn point", () => {
    expect(spawnPositionFor(0)).toEqual({ x: SPAWN_POINT.x, y: SPAWN_POINT.y, z: SPAWN_POINT.z });
  });

  it("keeps 50 consecutive spawns inside the courtyard and spread apart", () => {
    const spots = Array.from({ length: MAX_PLAYERS_PER_ROOM }, (_, i) => spawnPositionFor(i));
    spots.forEach((p) => expect(inCourtyard(p)).toBe(true));
    for (let i = 0; i < spots.length; i++) {
      for (let j = i + 1; j < spots.length; j++) {
        const d = Math.hypot(spots[i]!.x - spots[j]!.x, spots[i]!.z - spots[j]!.z);
        expect(d).toBeGreaterThanOrEqual(PLAYER_RADIUS * 3);
      }
    }
  });

  it("wraps indexes beyond the capacity back into the courtyard", () => {
    for (const i of [MAX_PLAYERS_PER_ROOM, 500, 100000, -3]) {
      expect(inCourtyard(spawnPositionFor(i))).toBe(true);
    }
  });
});

describe("freeSpawnPosition", () => {
  const [first, second] = [spawnPositionFor(0), spawnPositionFor(1)];

  it("puts a player in an empty hall on the spawn point", () => {
    expect(freeSpawnPosition([])).toEqual(first);
  });

  it("skips a taken slot", () => {
    expect(freeSpawnPosition([first])).toEqual(second);
  });

  it("reuses the first slot when it is free again", () => {
    expect(freeSpawnPosition([second])).toEqual(first);
  });

  it("counts a player between two slots against both of them", () => {
    const between = { x: (first.x + second.x) / 2, z: (first.z + second.z) / 2 };
    expect(Math.hypot(between.x - first.x, between.z - first.z)).toBeLessThan(2 * PLAYER_RADIUS);
    const spot = freeSpawnPosition([between]);
    expect(spot).not.toEqual(first);
    expect(spot).not.toEqual(second);
  });

  it("returns the slot farthest from its nearest player when every slot is taken", () => {
    const slots: { x: number; y: number; z: number }[] = [];
    for (let i = 0; ; i++) {
      const slot = spawnPositionFor(i);
      if (i > 0 && slot.x === first.x && slot.z === first.z) break;
      slots.push(slot);
    }
    // Everyone stands on their slot, except that one is moved 0.5 m off: the only largest gap.
    const loose = slots.length - 1;
    const occupied = slots.map((s, i) => (i === loose ? { x: s.x + 0.5, z: s.z } : s));
    expect(freeSpawnPosition(occupied)).toEqual(slots[loose]);
  });
});

describe("isInsideWorld", () => {
  it("accepts the spawn point and rejects each side", () => {
    expect(isInsideWorld(SPAWN_POINT.x, SPAWN_POINT.y, SPAWN_POINT.z)).toBe(true);
    expect(isInsideWorld(WORLD_BOUNDS.minX - 1, 0, 0)).toBe(false);
    expect(isInsideWorld(0, 0, WORLD_BOUNDS.maxZ + 1)).toBe(false);
    expect(isInsideWorld(0, SPAWN_POINT.y - 2, 0)).toBe(false);
    expect(isInsideWorld(0, SPAWN_POINT.y + 6, 0)).toBe(false);
  });
});
