import { describe, expect, it } from "vitest";
import {
  AREA_TINTS,
  CANDLE_COLORS,
  DECOR_COLORS,
  EVENING_LIGHT_COLORS,
  SHAFT_COLORS,
  FURNITURE_COLORS,
  LIGHT_COLORS,
  MOVE_MARKER_COLOR,
  PALETTE,
  ROOF_COLORS,
  WALL_COLORS,
  blend,
  contrastRatio,
  hexToRgb,
  isHexColor,
} from "./palette";

describe("PALETTE", () => {
  it("holds only #RRGGBB values", () => {
    for (const [name, value] of Object.entries(PALETTE)) {
      expect(isHexColor(value), name).toBe(true);
    }
  });

  it("gives every swatch its own value, so two names never alias by accident", () => {
    const values = Object.values(PALETTE).map((value) => value.toLowerCase());
    expect(new Set(values).size).toBe(values.length);
  });

  it("only uses palette values (or the one white base) in every role table", () => {
    const allowed = new Set<string>(Object.values(PALETTE));
    const roles = [
      LIGHT_COLORS,
      AREA_TINTS,
      WALL_COLORS,
      FURNITURE_COLORS,
      DECOR_COLORS,
      CANDLE_COLORS,
      EVENING_LIGHT_COLORS,
      SHAFT_COLORS,
      ROOF_COLORS,
      { marker: MOVE_MARKER_COLOR },
    ];
    for (const table of roles) {
      for (const [role, value] of Object.entries(table)) {
        if (role === "instanceBase") continue;
        expect(allowed.has(value), role).toBe(true);
      }
    }
  });

  it("keeps the four area floors distinguishable", () => {
    expect(new Set(Object.values(AREA_TINTS)).size).toBe(4);
  });

  it("matches the UI tokens it repeats", () => {
    expect(PALETTE.gold).toBe("#D9A441");
    expect(PALETTE.glassBlue).toBe("#5B84B1");
    expect(PALETTE.candleFlame).toBe("#FFC86B");
  });
});

describe("color helpers", () => {
  it("parses hex and rejects other forms", () => {
    expect(hexToRgb("#FF8000")).toEqual([255, 128, 0]);
    expect(() => hexToRgb("#fff")).toThrow();
  });

  it("computes WCAG ratios", () => {
    expect(contrastRatio([0, 0, 0], [255, 255, 255])).toBeCloseTo(21, 5);
    expect(contrastRatio([255, 255, 255], [255, 255, 255])).toBeCloseTo(1, 5);
  });

  it("blends alpha over a background", () => {
    expect(blend([0, 0, 0], 0.5, [200, 100, 50])).toEqual([100, 50, 25]);
  });
});
