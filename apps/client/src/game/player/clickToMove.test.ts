import { describe, expect, it } from "vitest";
import {
  ARRIVAL_RADIUS,
  STUCK_CHECK_SECONDS,
  STUCK_MIN_DISTANCE,
  directionToTarget,
  hasArrived,
  isStuck,
  type DirectionResult,
} from "./clickToMove";

const out = (): DirectionResult => ({ x: 0, z: 0, distance: 0 });

describe("directionToTarget", () => {
  it("returns a normalized planar direction and the distance", () => {
    const result = directionToTarget({ x: 0, z: 0 }, { x: 3, z: -4 }, out());
    expect(result.distance).toBeCloseTo(5);
    expect(result.x).toBeCloseTo(0.6);
    expect(result.z).toBeCloseTo(-0.8);
  });
  it("writes into the given object", () => {
    const target = out();
    expect(directionToTarget({ x: 1, z: 1 }, { x: 2, z: 1 }, target)).toBe(target);
  });
  it("returns a zero direction on the target", () => {
    const result = directionToTarget({ x: 2, z: 2 }, { x: 2, z: 2 }, out());
    expect(result).toEqual({ x: 0, z: 0, distance: 0 });
  });
});

describe("hasArrived", () => {
  it("is true at and inside the radius", () => {
    expect(hasArrived(ARRIVAL_RADIUS)).toBe(true);
    expect(hasArrived(0)).toBe(true);
  });
  it("is false beyond the radius", () => {
    expect(hasArrived(ARRIVAL_RADIUS + 0.01)).toBe(false);
  });
});

describe("isStuck", () => {
  it("is false before a full window has passed", () => {
    expect(isStuck(0, STUCK_CHECK_SECONDS - 0.01)).toBe(false);
  });
  it("is true after a window without progress", () => {
    expect(isStuck(STUCK_MIN_DISTANCE - 0.01, STUCK_CHECK_SECONDS)).toBe(true);
  });
  it("is false after a window with progress", () => {
    expect(isStuck(STUCK_MIN_DISTANCE, STUCK_CHECK_SECONDS)).toBe(false);
  });
});
