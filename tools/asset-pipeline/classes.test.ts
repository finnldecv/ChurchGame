import { ASSET_CLASSES } from "@church/shared";
import { describe, expect, it } from "vitest";
import { CLASS_LIMITS, INITIAL_ASSET_NAMES, INITIAL_DOWNLOAD_LIMIT_BYTES } from "./classes";

describe("class limits", () => {
  it("has a row for every asset class of the manifest", () => {
    expect(Object.keys(CLASS_LIMITS).sort()).toEqual([...ASSET_CLASSES].sort());
  });

  it("keeps the avatar at the plan budget: 5k triangles, one material, a 512 atlas", () => {
    expect(CLASS_LIMITS.avatar).toMatchObject({
      maxTriangles: 5000,
      maxMaterials: 1,
      maxTextureSize: 512,
    });
  });

  it("uses power-of-two texture limits", () => {
    for (const limits of Object.values(CLASS_LIMITS)) {
      expect(Math.log2(limits.maxTextureSize) % 1).toBe(0);
    }
  });

  it("keeps the initial download at 15 MB and only the courtyard in it", () => {
    expect(INITIAL_DOWNLOAD_LIMIT_BYTES).toBe(15_000_000);
    expect(INITIAL_ASSET_NAMES).toEqual(["area-courtyard"]);
  });
});
