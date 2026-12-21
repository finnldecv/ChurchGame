import { describe, expect, it } from "vitest";
import { createFrameSampler } from "./frameSampler";

const MEMORY = { geometries: 3, textures: 2, heapMb: 10 };

describe("createFrameSampler", () => {
  it("reports the average frame rate and the maxima", () => {
    const sampler = createFrameSampler();
    sampler.start();
    for (let i = 0; i < 60; i += 1) sampler.frame(1 / 60, 40 + (i % 5), 1000 + i);
    const report = sampler.finish(MEMORY);
    expect(report.frames).toBe(60);
    expect(report.fpsAverage).toBeCloseTo(60, 0);
    expect(report.fps1PercentLow).toBeCloseTo(60, 0);
    expect(report.callsMax).toBe(44);
    expect(report.trianglesMax).toBe(1059);
    expect(report).toMatchObject(MEMORY);
  });

  it("the 1 percent low reflects the slowest frames", () => {
    const sampler = createFrameSampler();
    sampler.start();
    for (let i = 0; i < 99; i += 1) sampler.frame(0.01, 1, 1); // 100 fps
    sampler.frame(0.1, 1, 1); // one 10 fps frame
    const report = sampler.finish(MEMORY);
    expect(report.fps1PercentLow).toBeCloseTo(10, 0);
    expect(report.fpsAverage).toBeGreaterThan(report.fps1PercentLow);
  });

  it("ignores frames before start and after finish, and starts clean again", () => {
    const sampler = createFrameSampler();
    sampler.frame(0.5, 99, 99);
    sampler.start();
    sampler.frame(0.02, 5, 6);
    sampler.finish(MEMORY);
    sampler.frame(0.5, 99, 99);
    sampler.start();
    sampler.frame(0.02, 1, 2);
    const report = sampler.finish(MEMORY);
    expect(report.frames).toBe(1);
    expect(report.callsMax).toBe(1);
  });

  it("returns zeros when no frame was seen", () => {
    const sampler = createFrameSampler();
    sampler.start();
    const report = sampler.finish(MEMORY);
    expect(report).toMatchObject({ frames: 0, fpsAverage: 0, fps1PercentLow: 0 });
  });
});
