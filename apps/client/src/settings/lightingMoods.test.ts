import { describe, expect, it } from "vitest";
import { isHexColor } from "../game/scenes/palette";
import {
  DEFAULT_LIGHTING,
  LIGHTING_MOODS,
  LIGHTING_PARAMETERS,
  parseLighting,
} from "./lightingMoods";

describe("lighting moods", () => {
  it("defaults to day", () => {
    expect(DEFAULT_LIGHTING).toBe("day");
  });

  it("parses only known ids", () => {
    expect(parseLighting("evening")).toBe("evening");
    expect(parseLighting("night")).toBeNull();
    expect(parseLighting(undefined)).toBeNull();
    expect(parseLighting(3)).toBeNull();
  });

  it("describes every mood with palette colors and sane numbers", () => {
    for (const id of LIGHTING_MOODS) {
      const p = LIGHTING_PARAMETERS[id];
      for (const color of [p.sunColor, p.hemisphereSky, p.hemisphereGround, p.fogColor]) {
        expect(isHexColor(color), id).toBe(true);
      }
      expect(p.sunIntensity).toBeGreaterThan(0);
      expect(p.lightmapScale).toBeGreaterThan(0);
      expect(p.sunDirection[1]).toBeGreaterThan(0);
    }
  });

  it("makes the evening dimmer outside and stronger at the lamps", () => {
    const { day, evening } = LIGHTING_PARAMETERS;
    expect(evening.sunIntensity).toBeLessThan(day.sunIntensity);
    expect(evening.lightmapScale).toBeLessThan(day.lightmapScale);
    expect(evening.lampScale).toBeGreaterThan(day.lampScale);
    expect(evening.shaftScale).toBeLessThan(day.shaftScale);
  });
});
