import { WORLD_AREAS, areaAt } from "@church/shared";
import { CHURCH_WALL_HEIGHT, WALL_THICKNESS } from "./sceneConstants";

// Spec 47. The pitched roofs as plain data, in world meters: two gables, the nave ridge running
// north-south and the chapel ridge east-west into it. No symbol of any kind.

export type Point = readonly [number, number, number];
type Polygon = readonly Point[];

const { nave, chapel } = WORLD_AREAS;

const EAVES = CHURCH_WALL_HEIGHT;
const NAVE_RIDGE = 12;
const CHAPEL_RIDGE = 10.5;
/** The slopes continue this far past the wall lines, so their edges hang below the eaves. */
const OVERHANG = 0.4;
/**
 * Half a wall. The eaves height is taken at the outer face, where the gable ends stand too: taken
 * at the wall line, the slopes would cut the wall tops and the outer edge would show through.
 */
const FACE = WALL_THICKNESS / 2;

const naveX = (nave.minX + nave.maxX) / 2;
const naveHalf = (nave.maxX - nave.minX) / 2;
const navePitch = (NAVE_RIDGE - EAVES) / (naveHalf + FACE);
const west = nave.minX - FACE;
const naveEast = nave.maxX + FACE;
const north = nave.minZ - FACE;
const south = nave.maxZ + FACE;

const chapelZ = (chapel.minZ + chapel.maxZ) / 2;
const chapelHalf = (chapel.maxZ - chapel.minZ) / 2;
const chapelPitch = (CHAPEL_RIDGE - EAVES) / (chapelHalf + FACE);
const chapelNorth = chapel.minZ - FACE;
const chapelSouth = chapel.maxZ + FACE;
const east = chapel.maxX + FACE;

/** Where the chapel roof meets the east nave slope at this height: the valley. */
const valleyX = (y: number) => naveEast - (y - EAVES) / navePitch;

function naveSlope(side: -1 | 1): Polygon {
  const x = naveX + side * (naveHalf + OVERHANG);
  const y = EAVES - (OVERHANG - FACE) * navePitch;
  return [
    [x, y, north],
    [x, y, south],
    [naveX, NAVE_RIDGE, south],
    [naveX, NAVE_RIDGE, north],
  ];
}

function chapelSlope(side: -1 | 1): Polygon {
  const z = chapelZ + side * (chapelHalf + OVERHANG);
  const y = EAVES - (OVERHANG - FACE) * chapelPitch;
  return [
    [valleyX(y), y, z],
    [east, y, z],
    [east, CHAPEL_RIDGE, chapelZ],
    [valleyX(CHAPEL_RIDGE), CHAPEL_RIDGE, chapelZ],
  ];
}

export const ROOF_SLOPES: readonly Polygon[] = [
  naveSlope(-1),
  naveSlope(1),
  chapelSlope(-1),
  chapelSlope(1),
];

const naveGable = (z: number): Polygon => [
  [west, EAVES, z],
  [naveEast, EAVES, z],
  [naveX, NAVE_RIDGE, z],
];

export const ROOF_GABLES: readonly Polygon[] = [
  naveGable(north),
  naveGable(south),
  [
    [east, EAVES, chapelNorth],
    [east, EAVES, chapelSouth],
    [east, CHAPEL_RIDGE, chapelZ],
  ],
];

/** The space under each roof, for the camera: triangular prisms standing on the wall tops. */
export const ROOF_HULLS: readonly Float32Array[] = [
  new Float32Array(
    [north, south].flatMap((z) => [west, EAVES, z, naveEast, EAVES, z, naveX, NAVE_RIDGE, z]),
  ),
  new Float32Array(
    [valleyX(CHAPEL_RIDGE), east].flatMap((x) => [
      x,
      EAVES,
      chapelNorth,
      x,
      EAVES,
      chapelSouth,
      x,
      CHAPEL_RIDGE,
      chapelZ,
    ]),
  ),
];

/** Non-indexed triangle positions: each convex polygon as a fan. */
export function triangulate(polygons: readonly Polygon[]): Float32Array {
  return new Float32Array(
    polygons.flatMap(([first, ...rest]) =>
      rest.slice(1).flatMap((point, i) => [...first!, ...rest[i]!, ...point]),
    ),
  );
}

/** Both roofs are hidden while the player is in the nave or the chapel. */
export function isUnderRoof(x: number, z: number): boolean {
  const area = areaAt(x, z);
  return area === "nave" || area === "chapel";
}
