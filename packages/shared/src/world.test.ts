import { describe, expect, it } from "vitest";
import { SPAWN_POINT, WORLD_AREAS, WORLD_BOUNDS, areaAt, type AreaId } from "./world";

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
