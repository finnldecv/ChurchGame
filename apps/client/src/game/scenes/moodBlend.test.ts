import { describe, expect, it } from "vitest";
import {
  MOOD_VALUES,
  blendMood,
  cloneMoodValues,
  moodTarget,
  stepBlend,
  type MoodValues,
} from "./moodBlend";

const { day, evening } = MOOD_VALUES;

describe("blendMood", () => {
  it("equals the first mood at 0 and the second at 1", () => {
    const out = cloneMoodValues(day);
    expect(blendMood(day, evening, 0, out)).toEqual(day);
    expect(blendMood(day, evening, 1, out)).toEqual(evening);
  });

  it("sits halfway at 0.5", () => {
    const out = cloneMoodValues(day);
    blendMood(day, evening, 0.5, out);
    expect(out.sunIntensity).toBeCloseTo((day.sunIntensity + evening.sunIntensity) / 2);
    expect(out.lampScale).toBeCloseTo((day.lampScale + evening.lampScale) / 2);
    expect(out.fogColor[2]).toBeCloseTo((day.fogColor[2] + evening.fogColor[2]) / 2);
  });

  it("is monotonic between the endpoints", () => {
    const out = cloneMoodValues(day);
    let previous = Infinity;
    let previousLamp = -Infinity;
    for (let i = 0; i <= 20; i++) {
      blendMood(day, evening, i / 20, out);
      expect(out.sunIntensity).toBeLessThanOrEqual(previous);
      expect(out.lampScale).toBeGreaterThanOrEqual(previousLamp);
      previous = out.sunIntensity;
      previousLamp = out.lampScale;
    }
  });

  it("keeps every color channel inside 0-1, even for t outside 0-1", () => {
    const out = cloneMoodValues(day);
    for (const t of [-3, -0.1, 0.3, 0.9, 1.4, 50]) {
      blendMood(day, evening, t, out);
      const colors: MoodValues["sunColor"][] = [
        out.sunColor,
        out.hemisphereSky,
        out.hemisphereGround,
        out.fogColor,
      ];
      for (const color of colors) for (const c of color) expect(c >= 0 && c <= 1).toBe(true);
    }
  });

  it("writes into `out` and leaves the inputs alone", () => {
    const before = JSON.stringify([day, evening]);
    blendMood(day, evening, 0.4, cloneMoodValues(day));
    expect(JSON.stringify([day, evening])).toBe(before);
  });
});

describe("stepBlend", () => {
  it("moves toward the target and stops on it", () => {
    expect(stepBlend(0, 1, 0.75, 1.5)).toBeCloseTo(0.5);
    expect(stepBlend(0.9, 1, 1, 1.5)).toBe(1);
    expect(stepBlend(1, 0, 0.75, 1.5)).toBeCloseTo(0.5);
    expect(stepBlend(0.1, 0, 1, 1.5)).toBe(0);
  });

  it("does not move when already there or when time does not pass", () => {
    expect(stepBlend(1, 1, 0.5, 1.5)).toBe(1);
    expect(stepBlend(0.3, 1, 0, 1.5)).toBe(0.3);
    expect(stepBlend(0.3, 1, -1, 1.5)).toBe(0.3);
  });

  it("jumps at once with a zero duration (reduced motion)", () => {
    expect(stepBlend(0, 1, 0.016, 0)).toBe(1);
    expect(stepBlend(1, 0, 0.016, 0)).toBe(0);
  });
});

describe("moodTarget", () => {
  it("maps day to 0 and evening to 1", () => {
    expect(moodTarget("day")).toBe(0);
    expect(moodTarget("evening")).toBe(1);
  });
});
