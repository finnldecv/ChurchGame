import { describe, expect, it } from "vitest";
import {
  BENCHES,
  CANDLE_SLOTS,
  CANDLE_SLOT_COUNT,
  CANDLE_STAND,
  FURNITURE_FOOTPRINTS,
  PEWS,
  PEW_SEATS,
  PRAYER_WALL,
  WELCOME_BOARD,
  type FurnitureBox,
} from "./furniture";
import { WORLD_AREAS, type Rect } from "./world";

const WALL_CLEARANCE = 1;
const DOOR_WIDTH = 3; // matches the client's DOOR_WIDTH (sceneConstants)
const MIN_AISLE = 3;

type Point = { x: number; z: number };

function corners(box: FurnitureBox): Point[] {
  const cos = Math.cos(box.rotY);
  const sin = Math.sin(box.rotY);
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([sx, sz]) => {
    const u = sx! * box.halfWidth;
    const v = sz! * box.halfDepth;
    return { x: box.x + u * cos + v * sin, z: box.z - u * sin + v * cos };
  });
}

/** Separating axis test for two rotated rectangles. Touching edges do not count as overlap. */
function overlaps(a: FurnitureBox, b: FurnitureBox): boolean {
  const ca = corners(a);
  const cb = corners(b);
  const axes = [a.rotY, b.rotY].flatMap((r) => [
    { x: Math.cos(r), z: -Math.sin(r) },
    { x: Math.sin(r), z: Math.cos(r) },
  ]);
  for (const axis of axes) {
    const project = (points: Point[]) => {
      const values = points.map((p) => p.x * axis.x + p.z * axis.z);
      return [Math.min(...values), Math.max(...values)] as const;
    };
    const [minA, maxA] = project(ca);
    const [minB, maxB] = project(cb);
    if (maxA <= minB + 1e-9 || maxB <= minA + 1e-9) return false;
  }
  return true;
}

// Door openings, derived the same way as the client's doorways.ts: the middle of the overlap of
// two touching areas, DOOR_WIDTH wide. Each is a segment on the shared edge.
function mid(aMin: number, aMax: number, bMin: number, bMax: number): number {
  return (Math.max(aMin, bMin) + Math.min(aMax, bMax)) / 2;
}
const { courtyard, nave, chapel, garden } = WORLD_AREAS;
const DOORS: { a: Point; b: Point }[] = [
  {
    a: {
      x: mid(courtyard.minX, courtyard.maxX, nave.minX, nave.maxX) - DOOR_WIDTH / 2,
      z: courtyard.minZ,
    },
    b: {
      x: mid(courtyard.minX, courtyard.maxX, nave.minX, nave.maxX) + DOOR_WIDTH / 2,
      z: courtyard.minZ,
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

function distanceToSegment(p: Point, a: Point, b: Point): number {
  const abx = b.x - a.x;
  const abz = b.z - a.z;
  const t = Math.max(
    0,
    Math.min(1, ((p.x - a.x) * abx + (p.z - a.z) * abz) / (abx * abx + abz * abz)),
  );
  return Math.hypot(p.x - (a.x + t * abx), p.z - (a.z + t * abz));
}

const insetRect = (r: Rect, by: number): Rect => ({
  minX: r.minX + by,
  maxX: r.maxX - by,
  minZ: r.minZ + by,
  maxZ: r.maxZ - by,
});

describe("furniture layout", () => {
  const everyBox = [...FURNITURE_FOOTPRINTS, ...CANDLE_SLOTS];

  it("has unique ids with the documented shapes", () => {
    const ids = everyBox.map((b) => b.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const pew of PEWS) expect(pew.id).toMatch(/^pew:nave-[LR]\d+$/);
    for (const bench of BENCHES) expect(bench.id).toMatch(/^bench:(courtyard|garden)-\d+$/);
    for (const slot of CANDLE_SLOTS) expect(slot.id).toMatch(/^slot:chapel-1-\d{2}$/);
    expect(PRAYER_WALL.id).toBe("wall:prayer");
    expect(WELCOME_BOARD.id).toBe("board:welcome");
  });

  it("keeps the ids the server will store stable", () => {
    expect(CANDLE_SLOTS).toHaveLength(CANDLE_SLOT_COUNT);
    expect(CANDLE_SLOTS[0]!.id).toBe("slot:chapel-1-01");
    expect(CANDLE_SLOTS[6]!.id).toBe("slot:chapel-1-07");
    expect(CANDLE_SLOTS[11]!.id).toBe("slot:chapel-1-12");
    expect(PEWS.some((p) => p.id === "pew:nave-L2")).toBe(true);
  });

  it("sizes pews and benches for their seat counts", () => {
    for (const pew of PEWS) expect(pew.halfWidth * 2).toBeCloseTo(PEW_SEATS * 0.55);
    for (const bench of BENCHES) expect(bench.halfWidth * 2).toBeCloseTo(2 * 0.55);
  });

  it("puts every box at least 1 m inside its own area", () => {
    for (const box of everyBox) {
      const inner = insetRect(WORLD_AREAS[box.area], WALL_CLEARANCE);
      for (const c of corners(box)) {
        expect(c.x, box.id).toBeGreaterThanOrEqual(inner.minX);
        expect(c.x, box.id).toBeLessThanOrEqual(inner.maxX);
        expect(c.z, box.id).toBeGreaterThanOrEqual(inner.minZ);
        expect(c.z, box.id).toBeLessThanOrEqual(inner.maxZ);
      }
    }
  });

  it("keeps every box at least 1 m from every doorway opening", () => {
    for (const box of everyBox) {
      for (const door of DOORS) {
        for (const c of corners(box)) {
          expect(distanceToSegment(c, door.a, door.b), box.id).toBeGreaterThanOrEqual(
            WALL_CLEARANCE,
          );
        }
      }
    }
  });

  it("leaves a nave aisle at least 3 m wide, wider than the doorway", () => {
    let leftEdge = -Infinity;
    let rightEdge = Infinity;
    for (const pew of PEWS) {
      for (const c of corners(pew)) {
        if (pew.x < 0) leftEdge = Math.max(leftEdge, c.x);
        else rightEdge = Math.min(rightEdge, c.x);
      }
    }
    expect(rightEdge - leftEdge).toBeGreaterThanOrEqual(MIN_AISLE);
    expect(rightEdge - leftEdge).toBeGreaterThanOrEqual(DOOR_WIDTH);
    expect(leftEdge).toBeLessThan(0);
    expect(rightEdge).toBeGreaterThan(0);
  });

  it("has no two overlapping footprints", () => {
    const boxes = FURNITURE_FOOTPRINTS;
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        expect(overlaps(boxes[i]!, boxes[j]!), `${boxes[i]!.id} / ${boxes[j]!.id}`).toBe(false);
      }
    }
  });

  it("puts all candle slots on top of the stand, apart from each other", () => {
    for (const slot of CANDLE_SLOTS) {
      for (const c of corners(slot)) {
        const dx = c.x - CANDLE_STAND.x;
        const dz = c.z - CANDLE_STAND.z;
        const cos = Math.cos(CANDLE_STAND.rotY);
        const sin = Math.sin(CANDLE_STAND.rotY);
        const u = dx * cos - dz * sin;
        const v = dx * sin + dz * cos;
        expect(Math.abs(u), slot.id).toBeLessThanOrEqual(CANDLE_STAND.halfWidth);
        expect(Math.abs(v), slot.id).toBeLessThanOrEqual(CANDLE_STAND.halfDepth);
      }
    }
    for (let i = 0; i < CANDLE_SLOTS.length; i++) {
      for (let j = i + 1; j < CANDLE_SLOTS.length; j++) {
        expect(overlaps(CANDLE_SLOTS[i]!, CANDLE_SLOTS[j]!)).toBe(false);
      }
    }
  });
});
