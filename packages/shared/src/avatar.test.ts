import { describe, expect, it } from "vitest";
import {
  BODY_PRESETS,
  DEFAULT_AVATAR,
  OUTFIT_COLORS,
  avatarSchema,
  bodyPresetFor,
  isBodyPresetId,
  isOutfitColorId,
  outfitColorFor,
} from "./avatar";

describe("avatar data", () => {
  it("has unique ids", () => {
    expect(new Set(OUTFIT_COLORS.map((c) => c.id)).size).toBe(OUTFIT_COLORS.length);
    expect(new Set(BODY_PRESETS.map((p) => p.id)).size).toBe(BODY_PRESETS.length);
  });

  it("has 8 colors with valid hex values and labels", () => {
    expect(OUTFIT_COLORS).toHaveLength(8);
    for (const color of OUTFIT_COLORS) {
      expect(color.hex).toMatch(/^#[0-9A-F]{6}$/);
      expect(color.label.length).toBeGreaterThan(0);
    }
  });

  it("has sensible preset scales", () => {
    expect(BODY_PRESETS.map((p) => p.id)).toEqual(["child", "man", "woman"]);
    for (const preset of BODY_PRESETS) {
      expect(preset.heightScale).toBeGreaterThan(0);
      expect(preset.heightScale).toBeLessThanOrEqual(1);
      expect(preset.widthScale).toBeGreaterThan(0);
    }
  });

  it("has a default that exists in both lists and passes the schema", () => {
    expect(isBodyPresetId(DEFAULT_AVATAR.bodyPreset)).toBe(true);
    expect(isOutfitColorId(DEFAULT_AVATAR.outfitColor)).toBe(true);
    expect(avatarSchema.safeParse(DEFAULT_AVATAR).success).toBe(true);
  });
});

describe("avatarSchema", () => {
  it("accepts every combination", () => {
    for (const p of BODY_PRESETS) {
      for (const c of OUTFIT_COLORS) {
        expect(avatarSchema.safeParse({ bodyPreset: p.id, outfitColor: c.id }).success).toBe(true);
      }
    }
  });

  it("rejects unknown ids, wrong types and missing fields", () => {
    expect(avatarSchema.safeParse({ bodyPreset: "robot", outfitColor: "gold" }).success).toBe(
      false,
    );
    expect(avatarSchema.safeParse({ bodyPreset: "man", outfitColor: "#ffffff" }).success).toBe(
      false,
    );
    expect(avatarSchema.safeParse({ bodyPreset: 1, outfitColor: "gold" }).success).toBe(false);
    expect(avatarSchema.safeParse({ bodyPreset: "man" }).success).toBe(false);
    expect(avatarSchema.safeParse(null).success).toBe(false);
    expect(avatarSchema.safeParse("man").success).toBe(false);
  });

  it("drops extra properties", () => {
    const parsed = avatarSchema.parse({ bodyPreset: "child", outfitColor: "sky", hp: 9999 });
    expect(parsed).toEqual({ bodyPreset: "child", outfitColor: "sky" });
  });
});

describe("lookup helpers", () => {
  it("find known ids", () => {
    expect(bodyPresetFor("child").id).toBe("child");
    expect(outfitColorFor("plum").hex).toBe("#7D5A8C");
  });

  it("fall back to the default for unknown ids", () => {
    expect(bodyPresetFor("giant").id).toBe(DEFAULT_AVATAR.bodyPreset);
    expect(bodyPresetFor(undefined).id).toBe(DEFAULT_AVATAR.bodyPreset);
    expect(outfitColorFor("neon").id).toBe(DEFAULT_AVATAR.outfitColor);
    expect(outfitColorFor(42).id).toBe(DEFAULT_AVATAR.outfitColor);
  });
});
