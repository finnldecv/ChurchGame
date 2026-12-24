import { WORLD_AREAS, type Rect } from "@church/shared";
import {
  COURTYARD_FACADE_LINE,
  COURTYARD_LOW_LINES,
  GARDEN_LINES,
} from "../../../../apps/client/src/game/scenes/outdoorWalls";
import {
  DOOR_WIDTH,
  LOW_WALL_HEIGHT,
  WALL_HEIGHT,
  WALL_THICKNESS,
} from "../../../../apps/client/src/game/scenes/sceneConstants";
import {
  buildWallSegments,
  type WallLine,
} from "../../../../apps/client/src/game/scenes/wallSegments";
import type { PaletteName } from "../../../../apps/client/src/game/scenes/palette";
import type { Part, Recipe } from "../types";

// Spec 44. The two outdoor areas: a `floor` mesh and one mesh with the rest, origin at the area
// center. Inside the walkable area everything is flat (there is no collider for it); hedges and
// plants stand along the walls.

const FLOOR_TOP = 0.02;
const BASE_TOP = 0.026;
/** Path stones end 4.8 cm up: under the 5 cm limit for things without a collider. */
const STONE_HEIGHT = 0.022;

const PATH_WIDTH = 2;
const PATH_STEP = 1.25;

const HEDGE_PIECE_LENGTH = 2;
/** How far a hedge reaches past the center of its wall line. */
const HALF_WALL = WALL_THICKNESS / 2;

function center(rect: Rect): { x: number; z: number } {
  return { x: (rect.minX + rect.maxX) / 2, z: (rect.minZ + rect.maxZ) / 2 };
}

/**
 * Hedge pieces on one wall line. Lines along x run through the corners (`extend`); lines along z
 * stop short of them, so two hedges never share a face.
 */
function hedges(line: WallLine, rect: Rect, extend: boolean): Part[] {
  const origin = center(rect);
  return buildWallSegments(line, DOOR_WIDTH).flatMap(({ from, to }) => {
    let start = from;
    let end = to;
    if (line.along === "z") {
      if (from === rect.minZ) start += HALF_WALL;
      if (to === rect.maxZ) end -= HALF_WALL;
    } else if (extend) {
      if (from === rect.minX) start -= HALF_WALL;
      if (to === rect.maxX) end += HALF_WALL;
    }
    const count = Math.max(1, Math.round((end - start) / HEDGE_PIECE_LENGTH));
    const length = (end - start) / count;
    return Array.from({ length: count }, (_, i): Part => {
      const along = start + (i + 0.5) * length;
      const x = line.along === "x" ? along : line.fixed;
      const z = line.along === "x" ? line.fixed : along;
      return {
        piece: "town/hedge-large.glb",
        size: [WALL_THICKNESS, LOW_WALL_HEIGHT, length],
        at: [x - origin.x, 0, z - origin.z],
        rotY: line.along === "x" ? Math.PI / 2 : 0,
        colors: { townLeaf: "leafGreen", townStone: "stoneLow", townStoneDark: "stoneLow" },
      };
    });
  });
}

/** The church facade until Spec 45: the same plain wall as the grey-box, with its doorway. */
function facade(rect: Rect): Part[] {
  const origin = center(rect);
  const line = COURTYARD_FACADE_LINE;
  return buildWallSegments(line, DOOR_WIDTH).map(({ from, to }) => ({
    box: [to - from, WALL_HEIGHT, WALL_THICKNESS],
    at: [(from + to) / 2 - origin.x, 0, line.fixed - origin.z],
    color: "stoneWarmWhite",
  }));
}

/** A straight walkway along the middle (x = 0), from local z `from` to `to`. */
function walkway(from: number, to: number, base: PaletteName): Part[] {
  const count = Math.round((to - from) / PATH_STEP);
  const step = (to - from) / count;
  const stones = Array.from({ length: count }, (_, i): Part => ({
    piece: "nature/path_stone.glb",
    size: [PATH_WIDTH - 0.2, STONE_HEIGHT, step - 0.05],
    at: [0, BASE_TOP, from + (i + 0.5) * step],
    // Every other slab turned round, so the pattern does not repeat.
    rotY: i % 2 === 0 ? 0 : Math.PI,
    colors: { stone: "stoneWarmWhite", stoneDark: "stoneWarmWhite", _defaultMat: "stoneWarmWhite" },
  }));
  return [
    {
      box: [PATH_WIDTH, BASE_TOP - FLOOR_TOP, to - from],
      at: [0, FLOOR_TOP, (from + to) / 2],
      color: base,
    },
    ...stones,
  ];
}

/** Distance of a tuft's center from the area edge: it leans on the hedge. */
const TUFT_INSET = 0.45;
const TUFTS = [
  { piece: "nature/grass.glb", size: [0.45, 0.3, 0.45] },
  { piece: "nature/plant_bush.glb", size: [0.5, 0.35, 0.5] },
  { piece: "nature/grass_leafs.glb", size: [0.4, 0.22, 0.4] },
] as const;

/** Light greenery (the user's choice): a tuft every few meters along the low walls. */
function greenery(rect: Rect, positions: readonly (readonly [number, number])[]): Part[] {
  const halfX = (rect.maxX - rect.minX) / 2;
  const halfZ = (rect.maxZ - rect.minZ) / 2;
  return positions.map(([side, along], i): Part => {
    // Side 0 west, 1 east, 2 north, 3 south.
    const x = side === 0 ? TUFT_INSET - halfX : side === 1 ? halfX - TUFT_INSET : along;
    const z = side === 2 ? TUFT_INSET - halfZ : side === 3 ? halfZ - TUFT_INSET : along;
    const tuft = TUFTS[i % TUFTS.length]!;
    return { ...tuft, at: [x, FLOOR_TOP, z], rotY: i, colors: { grass: "leafGreen" } };
  });
}

const COURTYARD_TUFTS = [
  [0, -11],
  [0, -6.5],
  [0, 5.5],
  [0, 10],
  [1, -10],
  [1, -3],
  [1, 2.5],
  [1, 12],
  [3, -12],
  [3, -7],
  [3, 6],
  [3, 11],
] as const;

const GARDEN_TUFTS = [
  [0, -12],
  [0, -7],
  [0, -3.5],
  [0, 4],
  [0, 9],
  [0, 13],
  [1, -10],
  [1, -5],
  [1, 3],
  [1, 7.5],
  [1, 12],
  [2, -18],
  [2, -10],
  [2, -5],
  [2, 6],
  [2, 12],
  [2, 17],
  [3, -16],
  [3, -9],
  [3, -4],
  [3, 5],
  [3, 10],
  [3, 17],
] as const;

/**
 * `ground` is what lies flat on the slab (the walkway). It is part of the `floor` mesh, which casts
 * no shadow: thin things that shadow themselves come out striped.
 */
function area(
  id: "courtyard" | "garden",
  floor: PaletteName,
  ground: Part[],
  rest: Part[],
): Recipe {
  const rect = WORLD_AREAS[id];
  const name = `area-${id}`;
  const slab: Part = {
    box: [rect.maxX - rect.minX, FLOOR_TOP, rect.maxZ - rect.minZ],
    at: [0, 0, 0],
    color: floor,
  };
  return {
    output: `area/${name}.glb`,
    meshes: [
      { name: "floor", parts: [slab, ...ground] },
      { name, parts: rest },
    ],
  };
}

const courtyard = WORLD_AREAS.courtyard;
const garden = WORLD_AREAS.garden;
const halfDepth = (rect: Rect) => (rect.maxZ - rect.minZ) / 2;

export const AREA_RECIPES: Recipe[] = [
  area(
    "courtyard",
    "stonePath",
    // From the church door, past the spawn point, to the garden door.
    walkway(-halfDepth(courtyard), halfDepth(courtyard), "stoneLow"),
    [
      ...facade(courtyard),
      // The south line meets the garden's strips at the corners: it must not run past them.
      ...COURTYARD_LOW_LINES.flatMap((line) => hedges(line, courtyard, false)),
      ...greenery(courtyard, COURTYARD_TUFTS),
    ],
  ),
  area(
    "garden",
    "grassLight",
    // Down the middle, between the flower beds, ending short of the far tree.
    walkway(-halfDepth(garden), 9.5, "stonePath"),
    [
      ...GARDEN_LINES.flatMap((line) => hedges(line, garden, true)),
      ...greenery(garden, GARDEN_TUFTS),
    ],
  ),
];
