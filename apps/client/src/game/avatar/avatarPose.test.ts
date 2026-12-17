import { describe, expect, it } from "vitest";
import { PLAYER_ANIMATIONS } from "@church/shared";
import { MOTION, computeAvatarPose, type AvatarPose } from "./avatarPose";

const fresh = (): AvatarPose => ({ y: 0, leanX: 0 });

describe("computeAvatarPose", () => {
  it("has a motion for every animation", () => {
    for (const name of PLAYER_ANIMATIONS) expect(MOTION[name]).toBeDefined();
  });

  it("idle does not lean and bobs by at most its amplitude", () => {
    const pose = computeAvatarPose("idle", 0.7, fresh());
    expect(pose.leanX).toBe(0);
    expect(Math.abs(pose.y)).toBeLessThanOrEqual(MOTION.idle.bobAmplitude);
  });

  it("walk leans less than run, and run bobs higher", () => {
    expect(computeAvatarPose("walk", 0, fresh()).leanX).toBe(MOTION.walk.lean);
    expect(MOTION.run.lean).toBeGreaterThan(MOTION.walk.lean);
    expect(MOTION.run.bobAmplitude).toBeGreaterThan(MOTION.walk.bobAmplitude);
  });

  it("bob reaches the amplitude at a quarter period", () => {
    const quarter = Math.PI / 2 / MOTION.run.bobFrequency;
    expect(computeAvatarPose("run", quarter, fresh()).y).toBeCloseTo(MOTION.run.bobAmplitude, 10);
  });

  it("is continuous in time", () => {
    const a = computeAvatarPose("run", 3, fresh()).y;
    const b = computeAvatarPose("run", 3 + 0.001, fresh()).y;
    expect(Math.abs(a - b)).toBeLessThan(
      MOTION.run.bobAmplitude * MOTION.run.bobFrequency * 0.001 * 1.01,
    );
  });

  it("writes into and returns the given object", () => {
    const out = fresh();
    expect(computeAvatarPose("walk", 1, out)).toBe(out);
  });
});
