import { describe, expect, it } from "vitest";
import { BODY_PRESETS, DEFAULT_AVATAR, OUTFIT_COLORS, PLAYER_HEIGHT } from "@church/shared";
import { colorFor, colorIndexFor, feetOffsetY, scaleFor } from "./avatarLook";

describe("scaleFor", () => {
  it("returns each preset's scales", () => {
    for (const preset of BODY_PRESETS) {
      expect(scaleFor(preset.id)).toEqual({
        width: preset.widthScale,
        height: preset.heightScale,
      });
    }
  });

  it("returns the same object every time (no allocation per frame)", () => {
    expect(scaleFor("child")).toBe(scaleFor("child"));
  });

  it("falls back to the default look for an unknown id", () => {
    expect(scaleFor("giant")).toBe(scaleFor(DEFAULT_AVATAR.bodyPreset));
  });
});

describe("colorFor and colorIndexFor", () => {
  it("map ids to the palette", () => {
    for (const [index, color] of OUTFIT_COLORS.entries()) {
      expect(colorFor(color.id)).toBe(color.hex);
      expect(colorIndexFor(color.id)).toBe(index);
    }
  });

  it("fall back to the default color for an unknown id", () => {
    expect(colorFor("neon")).toBe(colorFor(DEFAULT_AVATAR.outfitColor));
    expect(colorIndexFor("neon")).toBe(colorIndexFor(DEFAULT_AVATAR.outfitColor));
  });
});

describe("feetOffsetY", () => {
  it("is zero at full height", () => {
    expect(feetOffsetY(1)).toBeCloseTo(0);
  });

  it("keeps the feet on the physics capsule's feet for any scale", () => {
    for (const preset of BODY_PRESETS) {
      const center = feetOffsetY(preset.heightScale);
      // The scaled capsule's lowest point, relative to the unscaled body center.
      const feet = center - (PLAYER_HEIGHT / 2) * preset.heightScale;
      expect(feet).toBeCloseTo(-PLAYER_HEIGHT / 2);
    }
  });
});
