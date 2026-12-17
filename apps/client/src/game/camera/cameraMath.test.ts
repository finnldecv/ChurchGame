import { describe, expect, it } from "vitest";
import {
  CAMERA_COLLISION_MIN_DISTANCE,
  CAMERA_MAX_DISTANCE,
  CAMERA_MAX_PITCH,
  CAMERA_MIN_DISTANCE,
  CAMERA_MIN_PITCH,
} from "../../settings/cameraSettings";
import { clampDistance, clampPitch, resolveCollisionDistance } from "./cameraMath";

describe("clampPitch", () => {
  it("keeps values inside the range", () => {
    const mid = (CAMERA_MIN_PITCH + CAMERA_MAX_PITCH) / 2;
    expect(clampPitch(mid)).toBe(mid);
  });
  it("clamps at and beyond both limits", () => {
    expect(clampPitch(CAMERA_MIN_PITCH)).toBe(CAMERA_MIN_PITCH);
    expect(clampPitch(CAMERA_MAX_PITCH)).toBe(CAMERA_MAX_PITCH);
    expect(clampPitch(-5)).toBe(CAMERA_MIN_PITCH);
    expect(clampPitch(5)).toBe(CAMERA_MAX_PITCH);
  });
});

describe("clampDistance", () => {
  it("keeps values inside the range", () => {
    expect(clampDistance(5)).toBe(5);
  });
  it("clamps at and beyond both limits", () => {
    expect(clampDistance(CAMERA_MIN_DISTANCE)).toBe(CAMERA_MIN_DISTANCE);
    expect(clampDistance(CAMERA_MAX_DISTANCE)).toBe(CAMERA_MAX_DISTANCE);
    expect(clampDistance(0)).toBe(CAMERA_MIN_DISTANCE);
    expect(clampDistance(100)).toBe(CAMERA_MAX_DISTANCE);
  });
});

describe("resolveCollisionDistance", () => {
  it("returns the desired distance when nothing is hit", () => {
    expect(resolveCollisionDistance(6, null, 0.3)).toBe(6);
  });
  it("stops short of the hit by the offset", () => {
    expect(resolveCollisionDistance(6, 4, 0.3)).toBeCloseTo(3.7);
  });
  it("never exceeds the desired distance", () => {
    expect(resolveCollisionDistance(3, 5, 0.3)).toBe(3);
  });
  it("never goes below the minimum distance", () => {
    expect(resolveCollisionDistance(6, 0.2, 0.3)).toBe(CAMERA_COLLISION_MIN_DISTANCE);
    expect(resolveCollisionDistance(6, 1, 0.3, 0.9)).toBe(0.9);
  });
});
