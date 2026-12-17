import type { AreaId } from "./world";

// Furniture layout (Spec 22), in meters on the XZ plane. North is -Z. Client and server read this
// one definition (invariant 4). Counts and positions are design values, tuned by walking.
//
// Every box is centered at (x, z) and rotated by `rotY` about the Y axis, like a three.js object:
// its local +z (the "front") points at world (sin rotY, cos rotY). `halfWidth` is along the local
// x axis, `halfDepth` along the local z axis. Pews face the altar (north, -Z).

export interface FurnitureBox {
  /** Stable string id. Never reused for another thing: the server stores slot ids (Spec 25). */
  id: string;
  x: number;
  z: number;
  rotY: number;
  halfWidth: number;
  halfDepth: number;
  area: AreaId;
}

/** How near a player must be (m, to the box edge) for the prompt to show. */
export const PEW_REACH = 1.5;
export const BENCH_REACH = 1.5;
export const BOARD_REACH = 1.5;
export const CANDLE_SLOT_REACH = 1.2;

export const PEW_SEATS = 6;
export const BENCH_SEATS = 2;
export const CANDLE_SLOT_COUNT = 12;

/** Width of one seat along a pew or bench, in m. */
export const SEAT_WIDTH = 0.55;
/** Height of the seat surface above the floor, in m. A seated avatar's feet are here (Spec 23). */
export const SEAT_SURFACE_HEIGHT = 0.45;

const FACING_NORTH = Math.PI;
const FACING_SOUTH = 0;
const FACING_EAST = Math.PI / 2;
const FACING_WEST = -Math.PI / 2;

// --- Nave pews: rows on both sides of a central aisle. ---

const PEW_HALF_WIDTH = (PEW_SEATS * SEAT_WIDTH) / 2;
const PEW_HALF_DEPTH = 0.3;
/** Pew center distance from the nave axis (x = 0). The aisle between pews is 2 * (4 - 1.65). */
const PEW_CENTER_X = 4;
const PEW_ROWS = 8;
const PEW_FIRST_ROW_Z = -24;
const PEW_ROW_SPACING = 2.2;

function buildPews(): FurnitureBox[] {
  const pews: FurnitureBox[] = [];
  for (let row = 1; row <= PEW_ROWS; row++) {
    const z = PEW_FIRST_ROW_Z - (row - 1) * PEW_ROW_SPACING;
    for (const side of ["L", "R"] as const) {
      pews.push({
        id: `pew:nave-${side}${row}`,
        x: side === "L" ? -PEW_CENTER_X : PEW_CENTER_X,
        z,
        rotY: FACING_NORTH,
        halfWidth: PEW_HALF_WIDTH,
        halfDepth: PEW_HALF_DEPTH,
        area: "nave",
      });
    }
  }
  return pews;
}

export const PEWS: readonly FurnitureBox[] = buildPews();

// --- Benches: two seats each. ---

const BENCH_HALF_WIDTH = (BENCH_SEATS * SEAT_WIDTH) / 2;
const BENCH_HALF_DEPTH = 0.25;

function bench(id: string, area: AreaId, x: number, z: number, rotY: number): FurnitureBox {
  return { id, x, z, rotY, halfWidth: BENCH_HALF_WIDTH, halfDepth: BENCH_HALF_DEPTH, area };
}

export const BENCHES: readonly FurnitureBox[] = [
  bench("bench:courtyard-1", "courtyard", -9, 9, (Math.PI * 3) / 4),
  bench("bench:garden-1", "garden", -10, 25, FACING_NORTH),
  bench("bench:garden-2", "garden", 10, 25, FACING_NORTH),
  bench("bench:garden-3", "garden", -10, 35, FACING_SOUTH),
  bench("bench:garden-4", "garden", 10, 35, FACING_SOUTH),
  bench("bench:garden-5", "garden", -16, 30, FACING_EAST),
  bench("bench:garden-6", "garden", 16, 30, FACING_WEST),
];

// --- Candle stand: one in the chapel, with 12 slots on top, in two rows of six. ---

export const CANDLE_STAND: FurnitureBox = {
  id: "stand:chapel-1",
  x: 19.5,
  z: -34,
  rotY: FACING_WEST,
  halfWidth: 1.5,
  halfDepth: 0.4,
  area: "chapel",
};

const SLOT_HALF_SIZE = 0.1;
const SLOT_COLUMNS = CANDLE_SLOT_COUNT / 2;
const SLOT_COLUMN_SPACING = 0.5;
const SLOT_ROW_OFFSET = 0.18;

/** Local offset of a slot from the stand's center: `u` along its width, `v` along its depth. */
export function candleSlotLocal(index: number): { u: number; v: number } {
  const column = index % SLOT_COLUMNS;
  const row = Math.floor(index / SLOT_COLUMNS);
  return {
    u: (column - (SLOT_COLUMNS - 1) / 2) * SLOT_COLUMN_SPACING,
    v: row === 0 ? -SLOT_ROW_OFFSET : SLOT_ROW_OFFSET,
  };
}

function buildCandleSlots(): FurnitureBox[] {
  const { x, z, rotY } = CANDLE_STAND;
  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  const slots: FurnitureBox[] = [];
  for (let i = 0; i < CANDLE_SLOT_COUNT; i++) {
    const { u, v } = candleSlotLocal(i);
    slots.push({
      id: `slot:chapel-1-${String(i + 1).padStart(2, "0")}`,
      // local (u, v) to world, the same rotation three.js applies to a mesh.
      x: x + u * cos + v * sin,
      z: z - u * sin + v * cos,
      rotY,
      halfWidth: SLOT_HALF_SIZE,
      halfDepth: SLOT_HALF_SIZE,
      area: "chapel",
    });
  }
  return slots;
}

export const CANDLE_SLOTS: readonly FurnitureBox[] = buildCandleSlots();

// --- Boards: free-standing, in the courtyard. ---

/**
 * The prayer wall stands on the courtyard's west side and faces east, into the courtyard. The
 * plan lists it as its own space without a position (open question in progress-tracker.md).
 * Moving it is a change to this one object.
 */
export const PRAYER_WALL: FurnitureBox = {
  id: "wall:prayer",
  x: -13,
  z: 0,
  rotY: FACING_EAST,
  halfWidth: 2.5,
  halfDepth: 0.2,
  area: "courtyard",
};

/** The welcome board stands near the spawn point, beside the church doorway, facing south. */
export const WELCOME_BOARD: FurnitureBox = {
  id: "board:welcome",
  x: 5,
  z: -12.5,
  rotY: FACING_SOUTH,
  halfWidth: 1,
  halfDepth: 0.1,
  area: "courtyard",
};

/** Every solid footprint (what blocks the player). The slots sit on the stand, so they are not here. */
export const FURNITURE_FOOTPRINTS: readonly FurnitureBox[] = [
  ...PEWS,
  ...BENCHES,
  CANDLE_STAND,
  PRAYER_WALL,
  WELCOME_BOARD,
];
