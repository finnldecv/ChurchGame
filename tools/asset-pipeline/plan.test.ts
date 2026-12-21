import { describe, expect, it } from "vitest";
import { fitTextureSize, floorPowerOfTwo, planAsset, PlanError } from "./plan";

describe("planAsset", () => {
  it("takes the class from the folder and the limits from the class", () => {
    const plan = planAsset("prop/prop-pew.glb");
    expect(plan.assetClass).toBe("prop");
    expect(plan.name).toBe("prop-pew");
    expect(plan.limits.maxTextureSize).toBe(1024);
    expect(planAsset("avatar/avatar-base.glb").limits.maxTextureSize).toBe(512);
    expect(planAsset("fx/fx-glow.glb").limits.maxTextureSize).toBe(256);
  });

  it("puts the courtyard in the initial group and everything else in stream", () => {
    expect(planAsset("area/area-courtyard.glb").group).toBe("initial");
    expect(planAsset("area/area-nave.glb").group).toBe("stream");
    expect(planAsset("avatar/avatar-base.glb").group).toBe("stream");
  });

  it("refuses an unknown class folder", () => {
    expect(() => planAsset("monster/monster-big.glb")).toThrow(PlanError);
    expect(() => planAsset("monster/monster-big.glb")).toThrow(/unknown asset class folder/);
  });

  it("refuses nested paths, other extensions, bad names and a name without its class prefix", () => {
    expect(() => planAsset("prop/sub/prop-pew.glb")).toThrow(PlanError);
    expect(() => planAsset("prop/prop-pew.gltf")).toThrow(/only .glb/);
    expect(() => planAsset("prop/Prop_Pew.glb")).toThrow(/kebab-case/);
    expect(() => planAsset("prop/pew.glb")).toThrow(/prop-<something>/);
  });
});

describe("texture sizes", () => {
  it("floors to a power of two", () => {
    expect(floorPowerOfTwo(1000)).toBe(512);
    expect(floorPowerOfTwo(1024)).toBe(1024);
    expect(floorPowerOfTwo(3)).toBe(2);
    expect(floorPowerOfTwo(0)).toBe(1);
  });

  it("caps at the class limit", () => {
    expect(fitTextureSize(4096, 4096, 1024)).toEqual([1024, 1024]);
    expect(fitTextureSize(2048, 512, 512)).toEqual([512, 512]);
  });

  it("never upscales", () => {
    for (const side of [1, 3, 100, 300, 511, 513, 1500]) {
      const [width, height] = fitTextureSize(side, side + 7, 1024);
      expect(width).toBeLessThanOrEqual(side);
      expect(height).toBeLessThanOrEqual(side + 7);
    }
    expect(fitTextureSize(100, 100, 512)).toEqual([64, 64]);
  });

  it("brings a non-power-of-two image to the nearest lower power of two on each side", () => {
    expect(fitTextureSize(300, 200, 1024)).toEqual([256, 128]);
  });
});
