import { describe, expect, it } from "vitest";
import { MOVE_SEND_HZ, WORLD_BOUNDS, type MoveMessage } from "@church/shared";
import { ARRIVAL_TIMEOUT_SECONDS, createMovementSender, type LocalPose } from "./movementSender";

const FRAME = 1 / 60;

function setup() {
  const sent: MoveMessage[] = [];
  const sender = createMovementSender({ send: (m) => sent.push(m) });
  const pose: LocalPose = { x: 0, y: 0, z: 0, rotY: 0, anim: "idle" };
  /** Runs `seconds` of 60 fps frames, calling `step` before each tick. */
  const run = (seconds: number, step?: (frame: number) => void) => {
    const frames = Math.round(seconds * 60);
    for (let i = 0; i < frames; i++) {
      step?.(i);
      sender.tick(FRAME, pose);
    }
  };
  return { sent, sender, pose, run };
}

describe("movement sender", () => {
  it("sends at the configured rate while walking", () => {
    const { sent, pose, run } = setup();
    pose.anim = "walk";
    run(2, () => (pose.x += 0.05));
    expect(sent.length).toBeGreaterThanOrEqual(2 * MOVE_SEND_HZ - 1);
    expect(sent.length).toBeLessThanOrEqual(2 * MOVE_SEND_HZ + 1);
  });

  it("sends nothing while standing still after the first send", () => {
    const { sent, run } = setup();
    run(3);
    expect(sent.length).toBe(1);
  });

  it("sends again for a rotation-only change", () => {
    const { sent, pose, run } = setup();
    run(1);
    pose.rotY = 1;
    run(0.5);
    expect(sent.length).toBe(2);
    expect(sent[1]!.rotY).toBe(1);
  });

  it("sends again for an animation-only change", () => {
    const { sent, pose, run } = setup();
    run(1);
    pose.anim = "run";
    run(0.5);
    expect(sent.length).toBe(2);
    expect(sent[1]!.anim).toBe("run");
  });

  it("ignores a change below the epsilon", () => {
    const { sent, pose, run } = setup();
    run(1);
    pose.x = 0.004;
    pose.rotY = 0.004;
    run(1);
    expect(sent.length).toBe(1);
  });

  it("rounds to two decimals", () => {
    const { sent, pose, run } = setup();
    Object.assign(pose, { x: 1.23456, y: 0.2049, z: -7.8951, rotY: 2.71828 });
    run(0.5);
    expect(sent[0]).toEqual({ x: 1.23, y: 0.2, z: -7.9, rotY: 2.72, anim: "idle" });
  });

  it("does not queue sends after a long pause", () => {
    const { sent, sender, pose } = setup();
    sender.tick(30, pose);
    pose.x = 2;
    sender.tick(FRAME, pose);
    expect(sent.length).toBe(1);
  });

  it("never sends a pose outside the world", () => {
    const { sent, pose, run } = setup();
    pose.x = WORLD_BOUNDS.maxX + 10;
    run(1);
    pose.x = 0;
    pose.y = -30;
    run(1);
    expect(sent).toEqual([]);
  });

  describe("pause", () => {
    it("sends nothing while paused, and sends again after expectPose", () => {
      const { sent, sender, pose, run } = setup();
      run(0.5);
      const before = sent.length;
      sender.pause();
      pose.anim = "walk";
      run(2, () => (pose.x += 0.05));
      expect(sent.length).toBe(before);
      sender.expectPose(false);
      sender.teleportApplied();
      run(0.5, () => (pose.x += 0.05));
      expect(sent.length).toBeGreaterThan(before);
    });
  });

  describe("expectPose", () => {
    it("holds a nearby teleport until it is applied, then sends the new position flagged", () => {
      const { sent, sender, pose } = setup();
      sender.expectPose(true);
      // Still the old position, only 0.945 m from where the body is being sent.
      sender.tick(0.1, pose);
      expect(sent).toEqual([]);
      sender.teleportApplied();
      pose.x = 0.945;
      sender.tick(0.1, pose);
      expect(sent).toHaveLength(1);
      expect(sent[0]).toMatchObject({ x: 0.95, teleport: true });
    });

    it("flags only the first send after the release", () => {
      const { sent, sender, pose, run } = setup();
      run(0.5);
      sender.expectPose(true);
      pose.x = 12;
      run(0.5);
      expect(sent.length).toBe(1);
      sender.teleportApplied();
      run(0.5);
      expect(sent[1]).toMatchObject({ x: 12, teleport: true });
      pose.x = 12.3;
      run(0.5);
      expect(sent[2]?.teleport).toBeUndefined();
    });

    it("does not flag a correction", () => {
      const { sent, sender, pose, run } = setup();
      run(0.5);
      sender.expectPose(false);
      sender.teleportApplied();
      Object.assign(pose, { x: 3, z: 3 });
      run(0.5);
      expect(sent[1]?.teleport).toBeUndefined();
    });

    it("gives up waiting after the timeout", () => {
      const { sent, sender, run } = setup();
      sender.expectPose(true);
      run(ARRIVAL_TIMEOUT_SECONDS - 0.5);
      expect(sent).toEqual([]);
      run(1);
      expect(sent.length).toBe(1);
    });

    it("holds again after a pause that ends in a teleport", () => {
      const { sent, sender, pose, run } = setup();
      run(0.5);
      sender.pause();
      sender.expectPose(false);
      run(0.5);
      expect(sent.length).toBe(1);
      sender.teleportApplied();
      pose.x = 3;
      run(0.5);
      expect(sent.length).toBe(2);
    });
  });

  describe("pause and resume", () => {
    it("sends nothing while paused and carries on after resume", () => {
      const { sent, sender, pose, run } = setup();
      run(0.5);
      sender.pause();
      pose.x = 1;
      run(0.5);
      expect(sent.length).toBe(1);
      sender.resume();
      run(0.5);
      expect(sent.length).toBe(2);
      expect(sent[1]).toMatchObject({ x: 1 });
    });
  });
});
