import { describe, expect, it } from "vitest";
import { DECOR, DECOR_KINDS, type DecorItem } from "./decor";
import { FURNITURE_FOOTPRINTS, PEWS } from "./furniture";
import { MAX_PLAYERS_PER_ROOM } from "./constants";
import { PLAYER_RADIUS } from "./movement";
import { WORLD_AREAS, spawnPositionFor, type Rect } from "./world";

const DOOR_WIDTH = 3; // matches the client's DOOR_WIDTH (sceneConstants)
const DOORWAY_CLEARANCE = 1; // Spec 22
const WALL_HALF_THICKNESS = 0.2; // WALL_THICKNESS / 2
const WALL_MARGIN = 0.1;

type Point = { x: number; z: number };

function mid(aMin: number, aMax: number, bMin: number, bMax: number): number {
  return (Math.max(aMin, bMin) + Math.min(aMax, bMax)) / 2;
}

function distanceToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(p.x - (a.x + t * dx), p.z - (a.z + t * dz));
}

const { courtyard, nave, chapel, garden } = WORLD_AREAS;
const DOORS: { a: Point; b: Point }[] = [
  {
    a: {
      x: mid(courtyard.minX, courtyard.maxX, nave.minX, nave.maxX) - DOOR_WIDTH / 2,
      z: nave.maxZ,
    },
    b: {
      x: mid(courtyard.minX, courtyard.maxX, nave.minX, nave.maxX) + DOOR_WIDTH / 2,
      z: nave.maxZ,
    },
  },
  {
    a: { x: nave.maxX, z: mid(nave.minZ, nave.maxZ, chapel.minZ, chapel.maxZ) - DOOR_WIDTH / 2 },
    b: { x: nave.maxX, z: mid(nave.minZ, nave.maxZ, chapel.minZ, chapel.maxZ) + DOOR_WIDTH / 2 },
  },
  {
    a: {
      x: mid(courtyard.minX, courtyard.maxX, garden.minX, garden.maxX) - DOOR_WIDTH / 2,
      z: courtyard.maxZ,
    },
    b: {
      x: mid(courtyard.minX, courtyard.maxX, garden.minX, garden.maxX) + DOOR_WIDTH / 2,
      z: courtyard.maxZ,
    },
  },
];

/** Circle around the footprint: safe (never too small) for the clearance checks below. */
function boundingRadius(item: { halfWidth: number; halfDepth: number }): number {
  return Math.hypot(item.halfWidth, item.halfDepth);
}

function inset(rect: Rect, amount: number): Rect {
  return {
    minX: rect.minX + amount,
    maxX: rect.maxX - amount,
    minZ: rect.minZ + amount,
    maxZ: rect.maxZ - amount,
  };
}

describe("DECOR", () => {
  it("has unique ids that start with `decor:`", () => {
    const ids = DECOR.map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id.startsWith("decor:")).toBe(true);
  });

  it("uses only known kinds, and every kind appears at least once", () => {
    for (const item of DECOR) expect(DECOR_KINDS).toContain(item.kind);
    for (const kind of DECOR_KINDS) expect(DECOR.some((item) => item.kind === kind)).toBe(true);
  });

  it("gives a cylinder one radius and every item a positive size", () => {
    for (const item of DECOR) {
      expect(item.height, item.id).toBeGreaterThan(0);
      expect(item.halfWidth, item.id).toBeGreaterThan(0);
      if (item.shape === "cylinder") expect(item.halfWidth, item.id).toBe(item.halfDepth);
    }
  });

  it("keeps every item inside its area, clear of the walls", () => {
    for (const item of DECOR) {
      const r = boundingRadius(item);
      const inner = inset(WORLD_AREAS[item.area], WALL_HALF_THICKNESS + WALL_MARGIN);
      expect(item.x - r, item.id).toBeGreaterThanOrEqual(inner.minX);
      expect(item.x + r, item.id).toBeLessThanOrEqual(inner.maxX);
      expect(item.z - r, item.id).toBeGreaterThanOrEqual(inner.minZ);
      expect(item.z + r, item.id).toBeLessThanOrEqual(inner.maxZ);
    }
  });

  it("keeps every item at least 1 m from every doorway opening", () => {
    for (const item of DECOR) {
      const r = boundingRadius(item);
      for (const door of DOORS) {
        expect(distanceToSegment(item, door.a, door.b) - r, item.id).toBeGreaterThanOrEqual(
          DOORWAY_CLEARANCE,
        );
      }
    }
  });

  it("leaves the nave aisle empty", () => {
    const rowsMinZ = Math.min(...PEWS.map((p) => p.z)) - 1;
    const rowsMaxZ = Math.max(...PEWS.map((p) => p.z)) + 1;
    // Inner edges of the pews: the aisle runs between them, over the length of the pew rows.
    const innerLeft = Math.max(...PEWS.filter((p) => p.x < 0).map((p) => p.x + p.halfWidth));
    const innerRight = Math.min(...PEWS.filter((p) => p.x > 0).map((p) => p.x - p.halfWidth));
    expect(innerLeft).toBeLessThan(innerRight);
    for (const item of DECOR.filter((d) => d.area === "nave")) {
      const r = boundingRadius(item);
      const insideRows = item.z + r > rowsMinZ && item.z - r < rowsMaxZ;
      const insideAisle = item.x + r > innerLeft && item.x - r < innerRight;
      expect(insideRows && insideAisle, item.id).toBe(false);
    }
  });

  it("does not overlap furniture or other decor", () => {
    const others = [...FURNITURE_FOOTPRINTS, ...DECOR];
    for (const item of DECOR) {
      for (const other of others) {
        if (other.id === item.id) continue;
        const gap = Math.hypot(item.x - other.x, item.z - other.z);
        expect(gap, `${item.id} vs ${other.id}`).toBeGreaterThan(
          boundingRadius(item) + boundingRadius(other),
        );
      }
    }
  });

  it("never blocks a spawn slot of a full hall", () => {
    for (let i = 0; i < MAX_PLAYERS_PER_ROOM; i++) {
      const spawn = spawnPositionFor(i);
      for (const item of DECOR as readonly DecorItem[]) {
        const gap = Math.hypot(spawn.x - item.x, spawn.z - item.z);
        expect(gap, `slot ${i} vs ${item.id}`).toBeGreaterThan(
          boundingRadius(item) + PLAYER_RADIUS,
        );
      }
    }
  });

  it("places the altar at the north end of the nave, beyond the last pew row", () => {
    const altar = DECOR.find((item) => item.kind === "altar");
    expect(altar?.area).toBe("nave");
    const lastPewZ = Math.min(...PEWS.map((p) => p.z));
    expect(altar!.z).toBeLessThan(lastPewZ - altar!.halfDepth);
  });
});
