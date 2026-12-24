import { WORLD_AREAS, type Rect } from "@church/shared";
import {
  CHAPEL_RUNS,
  CHAPEL_UPPER_RUNS,
  FACADE_RUNS,
  FACADE_UPPER_RUNS,
  NAVE_RUNS,
  NAVE_UPPER_RUNS,
  baysOf,
  type WallRun,
} from "../../../../apps/client/src/game/scenes/churchWalls";
import {
  DOOR_COURTYARD_NAVE_X,
  DOOR_NAVE_CHAPEL_Z,
} from "../../../../apps/client/src/game/scenes/doorways";
import {
  CHURCH_WALL_HEIGHT,
  DOOR_WIDTH,
  WALL_HEIGHT,
  WALL_THICKNESS,
} from "../../../../apps/client/src/game/scenes/sceneConstants";
import type { PaletteName } from "../../../../apps/client/src/game/scenes/palette";
import type { ColorMap, Part, Recipe } from "../types";

// Spec 45. The church: walls of stone panels between wood posts with round arched windows, round
// arches over the doorways, corner pillars and a low gable on the front. No symbol of any kind.
// Style choices are the user's (2026-12-24).

const WALL_COLORS: ColorMap = {
  townWood: "woodWarm",
  townStone: "stoneWarmWhite",
  townStoneDark: "stoneLow",
};
const PILLAR_COLORS: ColorMap = { townStone: "stoneWarmWhite", townStoneDark: "stoneLow" };

/** The arch starts here; the opening below is fully clear (the player is 1.4 m). */
const ARCH_FROM = 2.6;
/** Corner pillars stand a little above their walls, so their tops never share a face. */
const PILLAR_RISE = 0.2;
const PILLAR_WIDTH = 0.45;
/** The window opening of `wall-window-round`, as parts of the bay length and the wall height. */
const PANE_WIDTH = 0.3;
const PANE_FROM = 0.22;
const PANE_HEIGHT = 0.56;
const GABLE_WIDTH = 9;
const GABLE_RISE = 1;

interface Origin {
  x: number;
  z: number;
}

function originOf(rect: Rect): Origin {
  return { x: (rect.minX + rect.maxX) / 2, z: (rect.minZ + rect.maxZ) / 2 };
}

/** Turns a position along a wall into local model coordinates. */
function on(run: Pick<WallRun, "along" | "fixed">, along: number, y: number, origin: Origin) {
  const x = run.along === "x" ? along : run.fixed;
  const z = run.along === "x" ? run.fixed : along;
  return [x - origin.x, y, z - origin.z] as const;
}

/** Kit walls run along z; along x they are turned a quarter. */
const turn = (along: "x" | "z") => (along === "x" ? Math.PI / 2 : 0);

/** One tier of panels, `WALL_HEIGHT` tall, standing at `base`. */
function wall(run: WallRun, origin: Origin, base = 0): Part[] {
  return baysOf(run).flatMap(({ center, length, window }): Part[] => {
    const panel: Part = {
      piece: window ? "town/wall-window-round.glb" : "town/wall.glb",
      size: [WALL_THICKNESS, WALL_HEIGHT, length],
      at: on(run, center, base, origin),
      rotY: turn(run.along),
      colors: WALL_COLORS,
    };
    if (!window) return [panel];
    // The kit window is a hole: a flat pane closes it, hidden at its edges inside the panel.
    const thin = 0.05;
    const wide = length * PANE_WIDTH;
    const pane: Part = {
      box:
        run.along === "x"
          ? [wide, WALL_HEIGHT * PANE_HEIGHT, thin]
          : [thin, WALL_HEIGHT * PANE_HEIGHT, wide],
      at: on(run, center, base + WALL_HEIGHT * PANE_FROM, origin),
      color: "glassBlue",
    };
    return [panel, pane];
  });
}

/** Both tiers of an 8 m wall: the upper one repeats the bays and closes over the doorways. */
function tiers(lower: readonly WallRun[], upper: readonly WallRun[], origin: Origin): Part[] {
  return [
    ...lower.flatMap((run) => wall(run, origin)),
    ...upper.flatMap((run) => wall(run, origin, WALL_HEIGHT)),
  ];
}

/** Two quarter arches, mirrored, over a doorway. */
function arch(along: "x" | "z", fixed: number, door: number, origin: Origin): Part[] {
  return [-1, 1].map((side): Part => ({
    piece: "town/wall-arch-top.glb",
    size: [WALL_THICKNESS, WALL_HEIGHT - ARCH_FROM, DOOR_WIDTH / 2],
    at: on({ along, fixed }, door + (side * DOOR_WIDTH) / 4, ARCH_FROM, origin),
    // The kit piece has its post toward +z: it goes to the outer side of its half.
    rotY: turn(along) + (side === 1 ? 0 : Math.PI),
    colors: WALL_COLORS,
  }));
}

function pillars(
  points: readonly (readonly [number, number])[],
  origin: Origin,
  wallHeight: number = CHURCH_WALL_HEIGHT,
): Part[] {
  return points.map(([x, z]): Part => ({
    piece: "town/pillar-stone.glb",
    size: [PILLAR_WIDTH, wallHeight + PILLAR_RISE, PILLAR_WIDTH],
    at: [x - origin.x, 0, z - origin.z],
    colors: PILLAR_COLORS,
  }));
}

const nave = WORLD_AREAS.nave;
const chapel = WORLD_AREAS.chapel;
const courtyard = WORLD_AREAS.courtyard;

const corners = (rect: Rect, z: readonly number[]) =>
  z.flatMap((at) => [[rect.minX, at] as const, [rect.maxX, at] as const]);

/** The church front, part of the courtyard model, in courtyard coordinates. */
export function facade(): Part[] {
  const origin = originOf(courtyard);
  const z = courtyard.minZ;
  const front = { along: "x", fixed: z } as const;
  return [
    ...tiers(FACADE_RUNS, FACADE_UPPER_RUNS, origin),
    ...arch("x", z, DOOR_COURTYARD_NAVE_X, origin),
    ...pillars(corners(nave, [z]), origin),
    ...pillars(corners(courtyard, [z]), origin, WALL_HEIGHT),
    {
      gable: [GABLE_WIDTH, GABLE_RISE, WALL_THICKNESS],
      at: on(front, DOOR_COURTYARD_NAVE_X, CHURCH_WALL_HEIGHT, origin),
      color: "stoneWarmWhite",
    },
    // A wood beam under the gable, proud of both faces.
    {
      box: [GABLE_WIDTH, 0.14, WALL_THICKNESS + 0.04],
      at: on(front, DOOR_COURTYARD_NAVE_X, CHURCH_WALL_HEIGHT - 0.07, origin),
      color: "woodWarm",
    },
  ];
}

const FLOOR_TOP = 0.02;

function slab(rect: Rect, color: PaletteName): Part {
  return {
    box: [rect.maxX - rect.minX, FLOOR_TOP, rect.maxZ - rect.minZ],
    at: [0, 0, 0],
    color,
  };
}

function interior(id: "nave" | "chapel", floor: Part[], walls: Part[]): Recipe {
  const name = `area-${id}`;
  return {
    output: `area/${name}.glb`,
    meshes: [
      { name: "floor", parts: floor },
      { name, parts: walls },
    ],
  };
}

/** The aisle runner: from the church door to just short of the altar, under 1 cm thick. */
const RUNNER = { width: 2, height: 0.008, from: -49.6, to: nave.maxZ - 0.5 };

function naveRecipe(): Recipe {
  const origin = originOf(nave);
  return interior(
    "nave",
    [
      slab(nave, "floorNave"),
      {
        box: [RUNNER.width, RUNNER.height, RUNNER.to - RUNNER.from],
        at: [0, FLOOR_TOP, (RUNNER.from + RUNNER.to) / 2 - origin.z],
        color: "roseDust",
      },
    ],
    [
      ...tiers(NAVE_RUNS, NAVE_UPPER_RUNS, origin),
      ...arch("z", nave.maxX, DOOR_NAVE_CHAPEL_Z, origin),
      ...pillars(corners(nave, [nave.minZ]), origin),
    ],
  );
}

function chapelRecipe(): Recipe {
  const origin = originOf(chapel);
  return interior(
    "chapel",
    [slab(chapel, "floorChapel")],
    [
      ...tiers(CHAPEL_RUNS, CHAPEL_UPPER_RUNS, origin),
      ...pillars(corners(chapel, [chapel.minZ, chapel.maxZ]), origin),
    ],
  );
}

export const CHURCH_RECIPES: Recipe[] = [naveRecipe(), chapelRecipe()];
