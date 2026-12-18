import { CANDLE_CRACKLE_RADIUS } from "@church/shared";
import { describe, expect, it } from "vitest";
import { crackleGain } from "./crackleGain";

describe("crackleGain", () => {
  it("is 0 at and beyond the radius", () => {
    expect(crackleGain(CANDLE_CRACKLE_RADIUS, 0.6)).toBe(0);
    expect(crackleGain(CANDLE_CRACKLE_RADIUS + 3, 0.6)).toBe(0);
    expect(crackleGain(Infinity, 0.6)).toBe(0);
  });
  it("is the base at distance 0", () => {
    expect(crackleGain(0, 0.6)).toBeCloseTo(0.6);
  });
  it("never rises with distance", () => {
    let previous = Infinity;
    for (let d = 0; d <= CANDLE_CRACKLE_RADIUS; d += 0.25) {
      const g = crackleGain(d, 1);
      expect(g).toBeLessThanOrEqual(previous);
      previous = g;
    }
  });
});

import { nearestDistance } from "./crackleGain";

describe("nearestDistance", () => {
  it("is Infinity with no candles", () => {
    expect(nearestDistance([], 0, 0)).toBe(Infinity);
  });
  it("picks the nearest", () => {
    expect(
      nearestDistance(
        [
          { x: 3, z: 4 },
          { x: 10, z: 0 },
        ],
        0,
        0,
      ),
    ).toBe(5);
  });
});
