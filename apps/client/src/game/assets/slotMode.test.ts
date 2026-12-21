import { EMPTY_ASSET_MANIFEST, type AssetEntry, type AssetManifest } from "@church/shared";
import { describe, expect, it } from "vitest";
import { slotMode } from "./slotMode";

const entry = (group: AssetEntry["group"]): AssetEntry => ({
  url: "/assets/models/x.glb",
  bytes: 1,
  triangles: 1,
  class: "area",
  group,
});

const manifest: AssetManifest = {
  ...EMPTY_ASSET_MANIFEST,
  assets: { "area-courtyard": entry("initial"), "area-nave": entry("stream") },
};

describe("slotMode", () => {
  it("waits while the manifest is unknown", () => {
    expect(slotMode(null, "area-courtyard", {})).toBe("pending");
  });

  it("falls back for an asset with no entry", () => {
    expect(slotMode(manifest, "area-chapel", {})).toBe("missing");
    expect(slotMode(EMPTY_ASSET_MANIFEST, "area-courtyard", {})).toBe("missing");
  });

  it("loads an initial asset at once", () => {
    expect(slotMode(manifest, "area-courtyard", {})).toBe("model");
  });

  it("holds a streamed asset until it is released", () => {
    expect(slotMode(manifest, "area-nave", {})).toBe("waiting");
    expect(slotMode(manifest, "area-nave", { "area-nave": true })).toBe("model");
  });
});
