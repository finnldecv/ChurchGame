import { describe, expect, it } from "vitest";
import {
  MAX_PLAYER_Y,
  MAX_SPEED_TOLERANCE,
  MOVE_MAX_ELAPSED_SECONDS,
  MOVE_MIN_ELAPSED_SECONDS,
  RUN_SPEED,
  SPAWN_POINT,
  WALK_SPEED,
  WORLD_BOUNDS,
} from "@church/shared";
import { validateMove, type Position } from "./movementValidator";

const origin: Position = { x: 0, y: 0, z: 0 };
const at = (x: number, z = 0, y = 0): Position => ({ x, y, z });

describe("validateMove", () => {
  it("accepts standing still", () => {
    expect(validateMove(origin, origin, 0.1)).toEqual({ ok: true, position: origin });
  });

  it("accepts walking, running and running plus tolerance", () => {
    expect(validateMove(origin, at(WALK_SPEED * 0.5), 0.5).ok).toBe(true);
    expect(validateMove(origin, at(RUN_SPEED * 0.5), 0.5).ok).toBe(true);
    expect(validateMove(origin, at(MAX_SPEED_TOLERANCE * 0.5 - 0.001), 0.5).ok).toBe(true);
  });

  it("accepts a normal first move right after join (one send interval)", () => {
    expect(validateMove(origin, at(0.5, 0.2), 0.0833).ok).toBe(true);
  });

  it("rejects speed above the limit", () => {
    expect(validateMove(origin, at(MAX_SPEED_TOLERANCE * 0.5 + 0.5), 0.5)).toEqual({
      ok: false,
      reason: "too_fast",
    });
  });

  it("rejects a jump across the map in one message", () => {
    expect(validateMove(at(-15, -15), at(15, 15), 0.1)).toEqual({ ok: false, reason: "too_fast" });
  });

  it("ignores vertical distance for speed", () => {
    expect(validateMove(origin, at(0, 0, 3), 0.1).ok).toBe(true);
  });

  it.each([
    ["west", at(WORLD_BOUNDS.minX - 0.1, 0)],
    ["east", at(WORLD_BOUNDS.maxX + 0.1, 0)],
    ["north", at(0, WORLD_BOUNDS.minZ - 0.1)],
    ["south", at(0, WORLD_BOUNDS.maxZ + 0.1)],
    ["too low", at(0, 0, SPAWN_POINT.y - 1.1)],
    ["too high", at(0, 0, SPAWN_POINT.y + MAX_PLAYER_Y + 0.1)],
  ])("rejects outside the world: %s", (_label, next) => {
    const near = { x: next.x, y: 0, z: next.z };
    expect(validateMove(near, next, 1)).toEqual({ ok: false, reason: "out_of_bounds" });
  });

  it("accepts the bounds themselves", () => {
    const edge = at(WORLD_BOUNDS.maxX, WORLD_BOUNDS.maxZ);
    expect(validateMove(edge, edge, 0.1).ok).toBe(true);
  });

  describe("time clamp", () => {
    it("drops messages closer together than the minimum", () => {
      expect(validateMove(origin, at(0.01), MOVE_MIN_ELAPSED_SECONDS - 0.001)).toEqual({
        ok: false,
        reason: "too_soon",
      });
    });

    it("never allows more total distance than real time would", () => {
      // 200 messages 1 ms apart, each asking for a 0.4 m step (below the per-message limit).
      let last = origin;
      let lastMs = 0;
      for (let ms = 1; ms <= 200; ms++) {
        const next = at(last.x + 0.4);
        const result = validateMove(last, next, (ms - lastMs) / 1000);
        if (result.ok) {
          last = result.position;
          lastMs = ms;
        }
      }
      expect(last.x).toBeLessThanOrEqual(MAX_SPEED_TOLERANCE * 0.2);
    });

    it("bounds the jump after a long gap", () => {
      const max = MAX_SPEED_TOLERANCE * MOVE_MAX_ELAPSED_SECONDS;
      expect(validateMove(origin, at(max - 0.01), 60).ok).toBe(true);
      expect(validateMove(origin, at(max + 0.5), 60)).toEqual({ ok: false, reason: "too_fast" });
    });
  });

  describe("teleport flag", () => {
    it("accepts a far jump into the courtyard", () => {
      const far = at(-14, -14);
      expect(validateMove(at(10, 10), far, 0.1, { teleport: true }).ok).toBe(true);
    });

    it("does not excuse a jump outside the courtyard", () => {
      expect(validateMove(origin, at(0, -30), 0.1, { teleport: true })).toEqual({
        ok: false,
        reason: "too_fast",
      });
    });

    it("does not excuse leaving the world", () => {
      const out = at(WORLD_BOUNDS.maxX + 1, 0);
      expect(validateMove(origin, out, 0.1, { teleport: true }).ok).toBe(false);
    });
  });
});
