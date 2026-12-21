import { EMPTY_ASSET_MANIFEST, type AssetEntry } from "@church/shared";
import { beforeEach, describe, expect, it } from "vitest";
import {
  initialAssetNames,
  isInitialAssetPending,
  resetAssetStore,
  useAssetStore,
} from "./assetStore";

const entry = (group: AssetEntry["group"]): AssetEntry => ({
  url: "/assets/models/x.glb",
  bytes: 1,
  triangles: 1,
  class: "area",
  group,
});
const manifest = {
  ...EMPTY_ASSET_MANIFEST,
  assets: { "area-courtyard": entry("initial"), "area-nave": entry("stream") },
};

describe("assetStore", () => {
  beforeEach(() => resetAssetStore());

  it("lists the initial group only", () => {
    expect(initialAssetNames(manifest)).toEqual(["area-courtyard"]);
  });

  it("keeps the first screen up until the manifest is known", () => {
    expect(isInitialAssetPending(null, {})).toBe(true);
  });

  it("counts the courtyard only: a streamed area never holds the first screen", () => {
    expect(isInitialAssetPending(manifest, {})).toBe(true);
    expect(isInitialAssetPending(manifest, { "area-courtyard": "loaded" })).toBe(false);
    expect(isInitialAssetPending(manifest, { "area-courtyard": "fallback" })).toBe(false);
  });

  it("is not pending when nothing is in the initial group (no manifest entries)", () => {
    expect(isInitialAssetPending(EMPTY_ASSET_MANIFEST, {})).toBe(false);
  });

  it("records settled and released once", () => {
    const { markSettled, release } = useAssetStore.getState();
    markSettled("area-nave", "loaded");
    release("area-nave");
    const before = useAssetStore.getState();
    markSettled("area-nave", "loaded");
    release("area-nave");
    expect(useAssetStore.getState().settled).toBe(before.settled);
    expect(useAssetStore.getState().released).toBe(before.released);
  });
});
