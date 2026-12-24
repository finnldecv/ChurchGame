import { WORLD_AREAS } from "@church/shared";
import { DOOR_COURTYARD_NAVE_X, DOOR_NAVE_CHAPEL_Z } from "./doorways";
import { COURTYARD_FACADE_LINE } from "./outdoorWalls";
import { DOOR_WIDTH } from "./sceneConstants";
import type { WallLine } from "./wallSegments";

// The church walls (Spec 45). Pure data: the colliders and grey-box (the area components), the
// kit models (`tools/asset-pipeline/kits`) and the light shafts read it, so windows, shafts and
// walls cannot drift apart. The courtyard owns the church front and the nave owns the wall it
// shares with the chapel.

const nave = WORLD_AREAS.nave;
const chapel = WORLD_AREAS.chapel;

export const NAVE_LINES: readonly WallLine[] = [
  { along: "x", fixed: nave.minZ, from: nave.minX, to: nave.maxX },
  { along: "z", fixed: nave.minX, from: nave.minZ, to: nave.maxZ },
  { along: "z", fixed: nave.maxX, from: nave.minZ, to: nave.maxZ, doors: [DOOR_NAVE_CHAPEL_Z] },
];

export const CHAPEL_LINES: readonly WallLine[] = [
  { along: "x", fixed: chapel.minZ, from: chapel.minX, to: chapel.maxX },
  { along: "x", fixed: chapel.maxZ, from: chapel.minX, to: chapel.maxX },
  { along: "z", fixed: chapel.maxX, from: chapel.minZ, to: chapel.maxZ },
];

/** A stretch of wall without a door, cut into equal bays by the model. */
export interface WallRun {
  along: "x" | "z";
  fixed: number;
  from: number;
  to: number;
  /** Every second bay is a window. */
  windows?: boolean;
}

export const BAY_LENGTH = 3;

export interface Bay {
  center: number;
  length: number;
  window: boolean;
}

/** A windowed run has an odd number of bays, so its windows sit symmetrically. */
export function baysOf({ from, to, windows = false }: WallRun): Bay[] {
  const ideal = (to - from) / BAY_LENGTH;
  const count = Math.max(1, windows ? 2 * Math.round((ideal - 1) / 2) + 1 : Math.round(ideal));
  const length = (to - from) / count;
  return Array.from({ length: count }, (_, i) => ({
    center: from + (i + 0.5) * length,
    length,
    window: windows && i % 2 === 1,
  }));
}

function run(line: WallLine, from: number, to: number, windows = false): WallRun {
  return { along: line.along, fixed: line.fixed, from, to, windows };
}

const [north, west, east] = NAVE_LINES as [WallLine, WallLine, WallLine];
const doorFrom = DOOR_NAVE_CHAPEL_Z - DOOR_WIDTH / 2;
const doorTo = DOOR_NAVE_CHAPEL_Z + DOOR_WIDTH / 2;

export const NAVE_RUNS: readonly WallRun[] = [
  run(north, nave.minX, nave.maxX),
  run(west, nave.minZ, chapel.minZ, true),
  run(west, chapel.minZ, chapel.maxZ, true),
  run(west, chapel.maxZ, nave.maxZ, true),
  // No windows in the wall shared with the chapel.
  run(east, nave.minZ, chapel.minZ, true),
  run(east, chapel.minZ, doorFrom),
  run(east, doorTo, chapel.maxZ),
  run(east, chapel.maxZ, nave.maxZ, true),
];

const [chapelNorth, chapelSouth, chapelEast] = CHAPEL_LINES as [WallLine, WallLine, WallLine];

export const CHAPEL_RUNS: readonly WallRun[] = [
  run(chapelNorth, chapel.minX, chapel.maxX, true),
  run(chapelSouth, chapel.minX, chapel.maxX, true),
  // Plain behind the candle stand, so the flames stand out.
  run(chapelEast, chapel.minZ, chapel.maxZ),
];

const front = COURTYARD_FACADE_LINE;
const frontDoorFrom = DOOR_COURTYARD_NAVE_X - DOOR_WIDTH / 2;
const frontDoorTo = DOOR_COURTYARD_NAVE_X + DOOR_WIDTH / 2;

export const FACADE_RUNS: readonly WallRun[] = [
  run(front, front.from, nave.minX),
  run(front, nave.minX, frontDoorFrom, true),
  run(front, frontDoorTo, nave.maxX, true),
  run(front, nave.maxX, front.to),
];

/** Where along the wall (z) the windows of a nave side wall are. West is -1, east is 1. */
export function naveWindowZs(side: -1 | 1): number[] {
  const x = side === -1 ? nave.minX : nave.maxX;
  return NAVE_RUNS.filter((r) => r.along === "z" && r.fixed === x)
    .flatMap(baysOf)
    .filter((bay) => bay.window)
    .map((bay) => bay.center);
}
