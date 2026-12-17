import { describe, expect, it } from "vitest";
import { PLAYER_ANIMATIONS, PLAYER_HEIGHT, PLAYER_RADIUS, RUN_SPEED, WALK_SPEED } from "./movement";

describe("movement constants", () => {
  it("runs faster than it walks", () => {
    expect(RUN_SPEED).toBeGreaterThan(WALK_SPEED);
  });

  it("has a capsule whose radius is less than half its height", () => {
    expect(PLAYER_RADIUS).toBeLessThan(PLAYER_HEIGHT / 2);
  });

  it("uses positive values", () => {
    for (const value of [WALK_SPEED, RUN_SPEED, PLAYER_HEIGHT, PLAYER_RADIUS]) {
      expect(value).toBeGreaterThan(0);
    }
  });
});

describe("PLAYER_ANIMATIONS", () => {
  it("is non-empty with no duplicates", () => {
    expect(PLAYER_ANIMATIONS.length).toBeGreaterThan(0);
    expect(new Set(PLAYER_ANIMATIONS).size).toBe(PLAYER_ANIMATIONS.length);
  });
});
