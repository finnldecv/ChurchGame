import { describe, expect, it } from "vitest";
import {
  CHAPEL_LINES,
  CHAPEL_RUNS,
  CHAPEL_UPPER_RUNS,
  FACADE_RUNS,
  FACADE_UPPER_RUNS,
  NAVE_LINES,
  NAVE_RUNS,
  NAVE_UPPER_RUNS,
  baysOf,
  naveWindowZs,
} from "./churchWalls";
import { CHURCH_FRONT_LINE, FRONT_WING_LINES } from "./outdoorWalls";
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
    ["facade", FACADE_RUNS, [CHURCH_FRONT_LINE, ...FRONT_WING_LINES]],
  ])("the %s model runs cover exactly the collider walls", (_, runs, lines) => {
    expect(solid([...runs])).toEqual(solid(segments(lines)));
  });

  it.each([
    ["nave", NAVE_UPPER_RUNS, NAVE_LINES],
    ["chapel", CHAPEL_UPPER_RUNS, CHAPEL_LINES],
    ["facade", FACADE_UPPER_RUNS, [CHURCH_FRONT_LINE]],
  ])("the %s upper runs cover the whole wall, doors too", (_, runs, lines) => {
    expect(solid([...runs])).toEqual(solid([...lines]));
  });

  it("has upper windows exactly above the lower ones", () => {
    const windows = (runs: typeof NAVE_RUNS) =>
      runs.flatMap((run) =>
        baysOf(run)
          .filter((bay) => bay.window)
          .map((bay) => `${run.along}:${run.fixed}:${bay.center}`),
      );
    expect(windows(NAVE_UPPER_RUNS)).toEqual(windows(NAVE_RUNS));
    expect(windows(CHAPEL_UPPER_RUNS)).toEqual(windows(CHAPEL_RUNS));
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
