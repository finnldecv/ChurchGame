import { DOOR_WIDTH, WALL_HEIGHT, WALL_THICKNESS } from "./sceneConstants";
import { buildWallSegments, type WallLine } from "./wallSegments";

export interface WallBox {
  key: string;
  position: [number, number, number];
  size: [number, number, number];
}

/** A box on a wall line, between two points along it and two heights. */
function boxOn(line: WallLine, from: number, to: number, bottom: number, top: number) {
  const length = to - from;
  const center = (from + to) / 2;
  const height = top - bottom;
  const y = bottom + height / 2;
  const box: Omit<WallBox, "key"> = {
    position: line.along === "x" ? [center, y, line.fixed] : [line.fixed, y, center],
    size: line.along === "x" ? [length, height, WALL_THICKNESS] : [WALL_THICKNESS, height, length],
  };
  return box;
}

/**
 * The solid boxes of one wall line, shared by the colliders and the grey-box. A wall taller than
 * `WALL_HEIGHT` is also closed above each of its doors (Spec 46).
 */
export function wallBoxes(line: WallLine, height: number): WallBox[] {
  const key = `${line.along}-${line.fixed}`;
  const boxes = buildWallSegments(line, DOOR_WIDTH).map((segment): WallBox => {
    // Walls running along x also cover the corner square at their open ends,
    // so perpendicular walls meet without a notch. The collider matches.
    const extend = line.along === "x" ? WALL_THICKNESS / 2 : 0;
    const from = segment.from === line.from ? segment.from - extend : segment.from;
    const to = segment.to === line.to ? segment.to + extend : segment.to;
    return { key: `${key}-${segment.from}`, ...boxOn(line, from, to, 0, height) };
  });
  if (height <= WALL_HEIGHT) return boxes;
  const lintels = (line.doors ?? []).map((door): WallBox => ({
    key: `${key}-door-${door}`,
    ...boxOn(line, door - DOOR_WIDTH / 2, door + DOOR_WIDTH / 2, WALL_HEIGHT, height),
  }));
  return [...boxes, ...lintels];
}
