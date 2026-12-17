import { describe, expect, it } from "vitest";
import { SnapshotBuffer, shortestAngleDelta, type RemotePose } from "./interpolation";

const pose = (x: number, rotY = 0, anim: RemotePose["anim"] = "idle", z = 0): RemotePose => ({
  x,
  y: 0,
  z,
  rotY,
  anim,
});
const out = (): RemotePose => pose(0);

describe("SnapshotBuffer", () => {
  it("returns false for an empty buffer", () => {
    expect(new SnapshotBuffer().sample(100, out())).toBe(false);
  });

  it("returns a snapshot exactly at its time", () => {
    const buffer = new SnapshotBuffer();
    buffer.push(0, pose(0));
    buffer.push(100, pose(2));
    const result = out();
    buffer.sample(100, result);
    expect(result.x).toBe(2);
  });

  it("blends at the midpoint", () => {
    const buffer = new SnapshotBuffer();
    buffer.push(0, pose(0));
    buffer.push(100, pose(2));
    const result = out();
    buffer.sample(50, result);
    expect(result.x).toBeCloseTo(1);
  });

  it("picks the right pair in a longer buffer", () => {
    const buffer = new SnapshotBuffer();
    [0, 1, 2, 3].forEach((x, i) => buffer.push(i * 100, pose(x)));
    const result = out();
    buffer.sample(250, result);
    expect(result.x).toBeCloseTo(2.5);
  });

  it("holds the last pose after the newest snapshot (no extrapolation)", () => {
    const buffer = new SnapshotBuffer();
    buffer.push(0, pose(0));
    buffer.push(100, pose(2));
    const result = out();
    buffer.sample(900, result);
    expect(result.x).toBe(2);
  });

  it("uses the first pose before the oldest snapshot", () => {
    const buffer = new SnapshotBuffer();
    buffer.push(100, pose(5));
    buffer.push(200, pose(6));
    const result = out();
    buffer.sample(0, result);
    expect(result.x).toBe(5);
  });

  it("turns the short way across +-PI", () => {
    const buffer = new SnapshotBuffer();
    buffer.push(0, pose(0, Math.PI - 0.1));
    buffer.push(100, pose(0, -Math.PI + 0.1));
    const result = out();
    buffer.sample(50, result);
    expect(Math.abs(Math.abs(result.rotY) - Math.PI)).toBeLessThan(1e-9);
  });

  it("snaps instead of sliding when snapshots are further apart than the threshold", () => {
    const buffer = new SnapshotBuffer(10, 5);
    buffer.push(0, pose(0));
    buffer.push(100, pose(20));
    const before = out();
    buffer.sample(99, before);
    expect(before.x).toBe(0);
    const after = out();
    buffer.sample(100, after);
    expect(after.x).toBe(20);
  });

  it("still blends a step just under the threshold", () => {
    const buffer = new SnapshotBuffer(10, 5);
    buffer.push(0, pose(0));
    buffer.push(100, pose(4));
    const result = out();
    buffer.sample(50, result);
    expect(result.x).toBeCloseTo(2);
  });

  it("drops the oldest snapshots past the capacity", () => {
    const buffer = new SnapshotBuffer(3);
    for (let i = 0; i < 6; i += 1) buffer.push(i * 100, pose(i));
    expect(buffer.length).toBe(3);
    const result = out();
    buffer.sample(0, result);
    expect(result.x).toBe(3);
  });

  it("switches animation at the snapshot, not before", () => {
    const buffer = new SnapshotBuffer();
    buffer.push(0, pose(0, 0, "idle"));
    buffer.push(100, pose(1, 0, "run"));
    const result = out();
    buffer.sample(60, result);
    expect(result.anim).toBe("idle");
    buffer.sample(100, result);
    expect(result.anim).toBe("run");
  });
});

describe("shortestAngleDelta", () => {
  it("wraps large differences", () => {
    expect(shortestAngleDelta(3, -3)).toBeCloseTo(2 * Math.PI - 6);
    expect(shortestAngleDelta(0, 0.5)).toBeCloseTo(0.5);
    expect(shortestAngleDelta(0, 7)).toBeCloseTo(7 - 2 * Math.PI);
  });
});
