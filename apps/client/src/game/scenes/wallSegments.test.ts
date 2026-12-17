import { describe, expect, it } from "vitest";
import { buildWallSegments } from "./wallSegments";

const length = (s: { from: number; to: number }) => s.to - s.from;

describe("buildWallSegments", () => {
  it("returns the whole wall when there are no doors", () => {
    expect(buildWallSegments({ along: "x", fixed: 0, from: -10, to: 10 }, 3)).toEqual([
      { from: -10, to: 10 },
    ]);
  });

  it("splits a wall with one 3 m door into two segments", () => {
    const segments = buildWallSegments({ along: "x", fixed: 0, from: -15, to: 15, doors: [0] }, 3);
    expect(segments).toHaveLength(2);
    expect(segments.reduce((sum, s) => sum + length(s), 0) + 3).toBeCloseTo(30);
    expect(segments[0]).toEqual({ from: -15, to: -1.5 });
    expect(segments[1]).toEqual({ from: 1.5, to: 15 });
  });

  it("handles several doors regardless of order", () => {
    const segments = buildWallSegments(
      { along: "z", fixed: 5, from: 0, to: 30, doors: [20, 10] },
      4,
    );
    expect(segments).toEqual([
      { from: 0, to: 8 },
      { from: 12, to: 18 },
      { from: 22, to: 30 },
    ]);
  });

  it("drops empty segments when a door touches the wall end", () => {
    const segments = buildWallSegments({ along: "x", fixed: 0, from: 0, to: 10, doors: [1.5] }, 3);
    expect(segments).toEqual([{ from: 3, to: 10 }]);
  });
});
