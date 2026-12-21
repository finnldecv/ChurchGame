import { describe, expect, it } from "vitest";
import { CAMERA_MAX_DISTANCE, CAMERA_MIN_DISTANCE } from "../../settings/cameraSettings";
import { isTap, pinchDistance, pointerSpan } from "./touchGestures";

describe("pinchDistance", () => {
  it("fingers apart zoom in, together zoom out", () => {
    expect(pinchDistance(5, 100, 150, 0.02)).toBeLessThan(5);
    expect(pinchDistance(5, 150, 100, 0.02)).toBeGreaterThan(5);
  });

  it("does not move when the span does not change (no jump on start)", () => {
    expect(pinchDistance(5, 120, 120)).toBe(5);
  });

  it("stays between 2 and 10 m", () => {
    expect(pinchDistance(3, 100, 900, 0.02)).toBe(CAMERA_MIN_DISTANCE);
    expect(pinchDistance(9, 900, 100, 0.02)).toBe(CAMERA_MAX_DISTANCE);
  });
});

describe("pointerSpan", () => {
  it("is the distance between the pointers", () => {
    expect(pointerSpan(0, 0, 3, 4)).toBe(5);
  });
});

describe("isTap", () => {
  it("a short still single touch is a tap", () => {
    expect(isTap(2, 120, false)).toBe(true);
  });

  it("a drag, a long press or a multi-touch is not", () => {
    expect(isTap(10, 100, false)).toBe(false);
    expect(isTap(2, 300, false)).toBe(false);
    expect(isTap(2, 100, true)).toBe(false);
  });
});
