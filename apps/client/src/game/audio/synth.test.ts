import { describe, expect, it } from "vitest";
import {
  LOOP_SECONDS,
  PAD_SPECS,
  SAMPLE_RATE,
  encodeWav,
  generateCrackle,
  generateFootstep,
  generatePad,
  type PadId,
} from "./synth";

const PAD_IDS = Object.keys(PAD_SPECS) as PadId[];

function inRange(samples: Float32Array): boolean {
  return samples.every((s) => Number.isFinite(s) && s >= -1 && s <= 1);
}

describe("generatePad", () => {
  it.each(PAD_IDS)("%s is finite, within -1..1 and loops without a jump", (id) => {
    const pad = generatePad(id);
    expect(pad.length).toBe(SAMPLE_RATE * LOOP_SECONDS);
    expect(inRange(pad)).toBe(true);
    const first = pad[0] ?? 0;
    const last = pad[pad.length - 1] ?? 0;
    expect(Math.abs(first - last)).toBeLessThan(0.1);
    // The seam step is no bigger than the largest step inside the loop.
    let maxStep = 0;
    for (let i = 1; i < pad.length; i++) {
      maxStep = Math.max(maxStep, Math.abs((pad[i] ?? 0) - (pad[i - 1] ?? 0)));
    }
    expect(Math.abs(first - last)).toBeLessThanOrEqual(maxStep + 1e-6);
  });
  it("differs per area", () => {
    expect(generatePad("nave")[1000]).not.toBeCloseTo(generatePad("garden")[1000] ?? 0, 3);
  });
});

describe("generateFootstep", () => {
  it.each([
    ["stone", 0],
    ["stone", 1],
    ["grass", 0],
    ["grass", 1],
  ] as const)("%s %i has the expected length and decays", (surface, variant) => {
    const step = generateFootstep(surface, variant);
    expect(step.length).toBe(Math.round(SAMPLE_RATE * 0.14));
    expect(inRange(step)).toBe(true);
    const quarter = Math.floor(step.length / 4);
    const energy = (from: number, to: number) =>
      step.slice(from, to).reduce((sum, s) => sum + s * s, 0);
    expect(energy(0, quarter)).toBeGreaterThan(energy(step.length - quarter, step.length));
  });
  it("is deterministic and the two variants differ", () => {
    expect(generateFootstep("stone", 0)).toEqual(generateFootstep("stone", 0));
    expect(generateFootstep("stone", 0)).not.toEqual(generateFootstep("stone", 1));
  });
});

describe("generateCrackle", () => {
  it("is not silent and stays in range", () => {
    const crackle = generateCrackle();
    expect(inRange(crackle)).toBe(true);
    expect(crackle.some((s) => Math.abs(s) > 0.05)).toBe(true);
  });
});

describe("encodeWav", () => {
  it("writes a correct header and size", () => {
    const bytes = encodeWav(new Float32Array([0, 1, -1, 0.5]), 22050);
    const view = new DataView(bytes.buffer);
    const text = (o: number, n: number) => String.fromCharCode(...bytes.slice(o, o + n));
    expect(bytes.length).toBe(44 + 8);
    expect(text(0, 4)).toBe("RIFF");
    expect(text(8, 4)).toBe("WAVE");
    expect(text(12, 4)).toBe("fmt ");
    expect(text(36, 4)).toBe("data");
    expect(view.getUint32(4, true)).toBe(bytes.length - 8);
    expect(view.getUint16(22, true)).toBe(1);
    expect(view.getUint32(24, true)).toBe(22050);
    expect(view.getUint16(34, true)).toBe(16);
    expect(view.getUint32(40, true)).toBe(8);
    expect(view.getInt16(46, true)).toBe(32767);
    expect(view.getInt16(48, true)).toBe(-32767);
  });
  it("generating every placeholder takes well under a second", () => {
    const start = performance.now();
    for (const id of PAD_IDS) generatePad(id);
    generateCrackle();
    expect(performance.now() - start).toBeLessThan(1000);
  });
});
