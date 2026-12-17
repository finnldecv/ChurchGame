import { describe, expect, it } from "vitest";
import { EMOTES, EMOTE_DURATION_SECONDS, PLAYER_ANIMATIONS, PLAYER_HEIGHT } from "@church/shared";
import {
  EMOTE_POSE,
  MOTION,
  SEATED_POSE,
  activeEmote,
  computeAvatarPose,
  createAvatarPose,
  type AvatarPose,
} from "./avatarPose";

const fresh = (): AvatarPose => createAvatarPose();
const DEGREES = Math.PI / 180;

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

describe("activeEmote", () => {
  it("shows the emote only while idle", () => {
    expect(activeEmote("idle", "pray")).toBe("pray");
    expect(activeEmote("walk", "pray")).toBe("");
    expect(activeEmote("run", "wave")).toBe("");
    expect(activeEmote("idle", "")).toBe("");
  });
});

describe("emote poses", () => {
  const idle = (emote: (typeof EMOTES)[number], t: number) =>
    computeAvatarPose("idle", 0, fresh(), emote, t);

  it("has finite values for every emote at start, middle, end and far past the end", () => {
    for (const emote of EMOTES) {
      for (const t of [-1, 0, 0.1, 1.25, 2.5, 10, 1000]) {
        const pose = idle(emote, t);
        for (const value of [pose.y, pose.leanX, pose.rollZ, pose.handX, pose.handY, pose.handZ]) {
          expect(Number.isFinite(value)).toBe(true);
        }
      }
    }
  });

  it("changes nothing for a walking or running avatar, whatever the emote", () => {
    for (const anim of ["walk", "run"] as const) {
      for (const emote of EMOTES) {
        const withEmote = computeAvatarPose(anim, 0.4, fresh(), emote, 1);
        expect(withEmote).toEqual(computeAvatarPose(anim, 0.4, fresh()));
      }
    }
  });

  it("wave rolls the body by at most its angle and shows the hand", () => {
    const max = EMOTE_POSE.wave.rollDegrees * DEGREES;
    let peak = 0;
    for (let t = 0; t <= 2.5; t += 0.01) peak = Math.max(peak, Math.abs(idle("wave", t).rollZ));
    expect(peak).toBeLessThanOrEqual(max + 1e-9);
    expect(peak).toBeGreaterThan(max * 0.9);
    expect(idle("wave", 1).handShown).toBe(true);
    expect(idle("wave", 0).rollZ).toBeCloseTo(0, 10);
  });

  it("wave is at rest again once its duration is over", () => {
    const pose = idle("wave", EMOTE_DURATION_SECONDS.wave! + 0.5);
    expect(pose.rollZ).toBeCloseTo(0, 10);
    expect(pose.handShown).toBe(false);
  });

  it("bow starts and ends upright and is at 35 degrees in the middle", () => {
    const duration = EMOTE_DURATION_SECONDS.bow!;
    expect(idle("bow", 0).leanX).toBeCloseTo(0, 10);
    expect(idle("bow", duration / 2).leanX).toBeCloseTo(35 * DEGREES, 10);
    expect(idle("bow", duration).leanX).toBeCloseTo(0, 10);
    expect(idle("bow", duration).handShown).toBe(false);
  });

  it("pray tilts 10 degrees, shows the hands in front, and holds", () => {
    const early = idle("pray", 0);
    expect(early.leanX).toBeCloseTo(0, 10);
    const held = idle("pray", 60);
    expect(held.leanX).toBeCloseTo(10 * DEGREES, 10);
    expect(held.handShown).toBe(true);
    expect(held.handZ).toBeGreaterThan(0);
  });

  it("kneel lowers the body by 40 percent of its height and tilts 8 degrees, and holds", () => {
    expect(idle("kneel", 0).y).toBeCloseTo(0, 10);
    const held = idle("kneel", 60);
    expect(held.y).toBeCloseTo(-PLAYER_HEIGHT * 0.4, 10);
    expect(held.leanX).toBeCloseTo(8 * DEGREES, 10);
    expect(held.handShown).toBe(false);
  });

  it("clears the hand and roll again when called with no emote", () => {
    const out = fresh();
    computeAvatarPose("idle", 0, out, "wave", 1);
    computeAvatarPose("idle", 0, out);
    expect(out.handShown).toBe(false);
    expect(out.rollZ).toBeCloseTo(0, 10);
  });
});

describe("seated pose", () => {
  const seated = (anim: (typeof PLAYER_ANIMATIONS)[number] = "idle", emote: "" | "pray" = "") =>
    computeAvatarPose(anim, 3.3, fresh(), emote, 5, true);

  it("has finite values", () => {
    const pose = seated();
    for (const value of [pose.y, pose.leanX, pose.rollZ, pose.scaleY]) {
      expect(Number.isFinite(value)).toBe(true);
    }
  });

  it("squashes the body to 55 percent and tilts it back 5 degrees", () => {
    const pose = seated();
    expect(pose.scaleY).toBeCloseTo(0.55, 10);
    expect(pose.leanX).toBeCloseTo(-5 * DEGREES, 10);
    expect(pose.rollZ).toBe(0);
  });

  it("keeps the feet on the floor: the squash is around the feet", () => {
    const pose = seated();
    // The capsule's lowest point, relative to the feet: center + offset - half the squashed height.
    const feet = pose.y - (PLAYER_HEIGHT / 2) * pose.scaleY;
    expect(feet).toBeCloseTo(-PLAYER_HEIGHT / 2, 10);
    // And the standing pose has the same feet.
    const standing = computeAvatarPose("idle", 0, fresh());
    expect(standing.y - (PLAYER_HEIGHT / 2) * standing.scaleY).toBeCloseTo(-PLAYER_HEIGHT / 2, 10);
  });

  it("is the same whatever the animation, and ignores an emote and the bob", () => {
    const reference = seated();
    for (const anim of PLAYER_ANIMATIONS) expect(seated(anim)).toEqual(reference);
    expect(seated("idle", "pray")).toEqual(reference);
    expect(reference.handShown).toBe(false);
  });

  it("is left again when not seated, with nothing left over", () => {
    const out = fresh();
    computeAvatarPose("idle", 0, out, "", 0, true);
    computeAvatarPose("idle", 0, out);
    expect(out.scaleY).toBe(1);
    expect(out.leanX).toBe(0);
  });

  it("exposes its tuning values", () => {
    expect(SEATED_POSE.heightRatio).toBe(0.55);
    expect(SEATED_POSE.tiltBackDegrees).toBe(5);
  });
});
