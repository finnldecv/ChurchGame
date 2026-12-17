import { describe, expect, it } from "vitest";
import {
  GRAPHICS_PARAMETERS,
  GRAPHICS_PRESETS,
  GRAPHICS_PRESET_LABELS,
  parsePreset,
} from "./graphicsPresets";

describe("graphics presets", () => {
  it("defines every parameter for every preset", () => {
    for (const id of GRAPHICS_PRESETS) {
      const p = GRAPHICS_PARAMETERS[id];
      expect(p.pixelRatioMax).toBeGreaterThan(0);
      expect(p.shadowMapSize).toBeGreaterThanOrEqual(0);
      expect(p.drawDistance).toBeGreaterThan(0);
      expect(typeof p.antialias).toBe("boolean");
      expect(typeof p.bloom).toBe("boolean");
      expect(GRAPHICS_PRESET_LABELS[id].name.length).toBeGreaterThan(0);
    }
  });

  it("increases shadows, pixel ratio and draw distance from Super light to Beautiful", () => {
    const [low, mid, high] = GRAPHICS_PRESETS.map((id) => GRAPHICS_PARAMETERS[id]);
    expect(low!.shadowMapSize).toBeLessThan(mid!.shadowMapSize);
    expect(mid!.shadowMapSize).toBeLessThan(high!.shadowMapSize);
    expect(low!.pixelRatioMax).toBeLessThan(mid!.pixelRatioMax);
    expect(mid!.pixelRatioMax).toBeLessThan(high!.pixelRatioMax);
    expect(low!.drawDistance).toBeLessThan(mid!.drawDistance);
    expect(mid!.drawDistance).toBeLessThan(high!.drawDistance);
  });

  it("parses valid ids", () => {
    for (const id of GRAPHICS_PRESETS) expect(parsePreset(id)).toBe(id);
  });

  it("rejects unknown strings and non-strings", () => {
    for (const bad of ["ultra", "", "Balanced", null, undefined, 1, {}, ["balanced"]]) {
      expect(parsePreset(bad)).toBeNull();
    }
  });
});
