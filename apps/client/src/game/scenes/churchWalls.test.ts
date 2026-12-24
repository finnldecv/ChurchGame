import { describe, expect, it } from "vitest";
import {
  CHAPEL_LINES,
  CHAPEL_RUNS,
  FACADE_RUNS,
  NAVE_LINES,
  NAVE_RUNS,
  baysOf,
  naveWindowZs,
} from "./churchWalls";
import { COURTYARD_FACADE_LINE } from "./outdoorWalls";
import { DOOR_WIDTH } from "./sceneConstants";
import { buildWallSegments, type WallLine } from "./wallSegments";

/** The solid stretches of a set of walls, with touching ones joined. */
function solid(spans: { along: string; fixed: number; from: number; to: number }[]): string[] {
  const out: { key: string; from: number; to: number }[] = [];
  const sorted = [...spans].sort(
    (a, b) => a.along.localeCompare(b.along) || a.fixed - b.fixed || a.from - b.from,
  );
  for (const { along, fixed, from, to } of sorted) {
    const key = `${along}:${fixed}`;
    const last = out.at(-1);
    if (last && last.key === key && Math.abs(last.to - from) < 1e-9) last.to = to;
    else out.push({ key, from, to });
  }
  return out.map((s) => `${s.key} ${s.from}..${s.to}`);
}

const segments = (lines: readonly WallLine[]) =>
  lines.flatMap((line) => buildWallSegments(line, DOOR_WIDTH).map((s) => ({ ...line, ...s })));

describe("church walls", () => {
  it.each([
    ["nave", NAVE_RUNS, NAVE_LINES],
    ["chapel", CHAPEL_RUNS, CHAPEL_LINES],
    ["facade", FACADE_RUNS, [COURTYARD_FACADE_LINE]],
  ])("the %s model runs cover exactly the collider walls", (_, runs, lines) => {
    expect(solid([...runs])).toEqual(solid(segments(lines)));
  });

  it("puts a window in every second bay, symmetric in the run", () => {
    const bays = baysOf({ along: "x", fixed: 0, from: 0, to: 15, windows: true });
    expect(bays.map((bay) => bay.window)).toEqual([false, true, false, true, false]);
    expect(baysOf({ along: "x", fixed: 0, from: 0, to: 15 }).some((bay) => bay.window)).toBe(false);
  });

  it("has no nave window in the wall shared with the chapel", () => {
    expect(naveWindowZs(1).filter((z) => z > -40 && z < -28)).toEqual([]);
    expect(naveWindowZs(-1).length).toBeGreaterThan(naveWindowZs(1).length);
  });
});
