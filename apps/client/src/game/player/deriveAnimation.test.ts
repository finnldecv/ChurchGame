import { describe, expect, it } from "vitest";
import { deriveAnimation, IDLE_SPEED_EPSILON } from "./deriveAnimation";

describe("deriveAnimation", () => {
  it("is idle when standing still, with or without the run key", () => {
    expect(deriveAnimation(0, false)).toBe("idle");
    expect(deriveAnimation(0, true)).toBe("idle");
  });

  it("is idle just below the epsilon and moving at the epsilon", () => {
    expect(deriveAnimation(IDLE_SPEED_EPSILON - 0.001, false)).toBe("idle");
    expect(deriveAnimation(IDLE_SPEED_EPSILON, false)).toBe("walk");
  });

  it("walks when moving without run", () => {
    expect(deriveAnimation(3, false)).toBe("walk");
  });

  it("runs when moving with run", () => {
    expect(deriveAnimation(6, true)).toBe("run");
  });
});
