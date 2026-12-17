/** A straight wall. `along` is the axis it runs along; `fixed` is its position on the other axis. */
export interface WallLine {
  along: "x" | "z";
  fixed: number;
  from: number;
  to: number;
  /** Door centers, measured along the wall axis in world meters. */
  doors?: readonly number[];
}

export interface WallSegment {
  from: number;
  to: number;
}

/** Splits a wall into its solid segments by removing a gap of `doorWidth` at each door. */
export function buildWallSegments(line: WallLine, doorWidth: number): WallSegment[] {
  const doors = [...(line.doors ?? [])].sort((a, b) => a - b);
  const segments: WallSegment[] = [];
  let start = line.from;
  for (const center of doors) {
    const gapStart = Math.max(center - doorWidth / 2, line.from);
    const gapEnd = Math.min(center + doorWidth / 2, line.to);
    if (gapStart > start) segments.push({ from: start, to: gapStart });
    start = Math.max(start, gapEnd);
  }
  if (line.to > start) segments.push({ from: start, to: line.to });
  return segments;
}
