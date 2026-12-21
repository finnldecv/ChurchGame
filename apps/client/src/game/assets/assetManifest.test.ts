import { EMPTY_ASSET_MANIFEST } from "@church/shared";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetAssetStore, useAssetStore } from "../../stores/assetStore";
import {
  INITIAL_ASSET_TIMEOUT_MS,
  fetchAssetManifest,
  loadAssetManifest,
  resetManifestLoad,
  resetWarnings,
} from "./assetManifest";

const entry = {
  url: "/assets/models/area-courtyard.aa.glb",
  bytes: 1,
  triangles: 1,
  class: "area",
  group: "initial",
};
const valid = { v: 1, assets: { "area-courtyard": entry }, decoders: {} };

function response(body: unknown, ok = true) {
  return { ok, json: async () => body };
}

describe("fetchAssetManifest", () => {
  it("reads a valid manifest", async () => {
    const { manifest, found } = await fetchAssetManifest(async () => response(valid));
    expect(found).toBe(true);
    expect(Object.keys(manifest.assets)).toEqual(["area-courtyard"]);
  });

  it("gives the empty manifest for a missing file (404)", async () => {
    const result = await fetchAssetManifest(async () => response({}, false));
    expect(result).toEqual({ manifest: EMPTY_ASSET_MANIFEST, found: false });
  });

  it("gives the empty manifest for garbage JSON (a dev server answers an HTML page)", async () => {
    const result = await fetchAssetManifest(async () => ({
      ok: true,
      json: async () => JSON.parse("<!doctype html>"),
    }));
    expect(result.found).toBe(false);
  });

  it("gives the empty manifest when the network fails", async () => {
    const result = await fetchAssetManifest(async () => {
      throw new TypeError("Failed to fetch");
    });
    expect(result.found).toBe(false);
  });

  it("gives the empty manifest for wrong types and ignores unknown keys", async () => {
    expect((await fetchAssetManifest(async () => response("text"))).found).toBe(false);
    expect((await fetchAssetManifest(async () => response({ v: "1", assets: 3 }))).found).toBe(
      false,
    );
    const withExtra = await fetchAssetManifest(async () => response({ ...valid, surprise: true }));
    expect(withExtra.found).toBe(true);
  });
});

describe("loadAssetManifest", () => {
  let warn: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    resetManifestLoad();
    resetAssetStore();
    resetWarnings();
    warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => warn.mockRestore());

  it("with no manifest: stores the empty one, warns once, never throws", async () => {
    await loadAssetManifest(async () => response({}, false));
    await loadAssetManifest(async () => response({}, false));
    expect(useAssetStore.getState().manifest).toEqual(EMPTY_ASSET_MANIFEST);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("stores a valid manifest without a warning", async () => {
    await loadAssetManifest(async () => response(valid));
    expect(Object.keys(useAssetStore.getState().manifest!.assets)).toEqual(["area-courtyard"]);
    expect(warn).not.toHaveBeenCalled();
  });

  it("stops the first screen waiting for a courtyard that never settles", async () => {
    let fire: () => void = () => {};
    let delay = 0;
    await loadAssetManifest(
      async () => response(valid),
      (callback, ms) => {
        fire = callback;
        delay = ms;
      },
    );
    expect(delay).toBe(INITIAL_ASSET_TIMEOUT_MS);
    expect(useAssetStore.getState().settled["area-courtyard"]).toBeUndefined();
    fire();
    expect(useAssetStore.getState().settled["area-courtyard"]).toBe("fallback");
    expect(String(warn.mock.calls[0]?.[0])).toContain("area-courtyard");
  });
});
