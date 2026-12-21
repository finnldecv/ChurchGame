import { describe, expect, it } from "vitest";
import {
  DEFAULT_BASIS_TRANSCODER_PATH,
  DEFAULT_DRACO_DECODER_PATH,
  EMPTY_ASSET_MANIFEST,
  assetManifestSchema,
  parseAssetManifest,
} from "./assetManifest";

const entry = {
  url: "/assets/models/area-nave.1a2b3c.glb",
  bytes: 120_000,
  triangles: 9000,
  class: "area",
  group: "stream",
};

const valid = {
  v: 1,
  assets: {
    "area-nave": { ...entry, lightmap: { url: "/assets/models/lm-nave.9f.ktx2", intensity: 1.2 } },
    "prop-pew": { ...entry, url: "/assets/models/prop-pew.77.glb", class: "prop" },
  },
  decoders: { draco: "/assets/decoders/draco/", basis: "/assets/decoders/basis/" },
};

describe("parseAssetManifest", () => {
  it("reads a valid manifest", () => {
    const manifest = parseAssetManifest(valid);
    expect(Object.keys(manifest.assets)).toEqual(["area-nave", "prop-pew"]);
    expect(manifest.assets["area-nave"]?.lightmap?.intensity).toBe(1.2);
    expect(manifest.decoders.draco).toBe("/assets/decoders/draco/");
    expect(assetManifestSchema.safeParse(valid).success).toBe(true);
  });

  it.each([null, undefined, 42, "text", [], {}, { v: 2, assets: {} }])(
    "gives the empty manifest for %j",
    (input) => {
      expect(parseAssetManifest(input)).toEqual(EMPTY_ASSET_MANIFEST);
    },
  );

  it("does not throw on hostile shapes", () => {
    const inputs = [
      { v: 1, assets: null },
      { v: 1, assets: [1, 2] },
      { v: 1, assets: { "area-nave": null } },
      { v: 1, assets: { "area-nave": { ...entry, bytes: "big" } } },
      { v: 1, decoders: 5 },
    ];
    for (const input of inputs) {
      expect(() => parseAssetManifest(input)).not.toThrow();
    }
  });

  it("drops a bad entry and keeps the good ones", () => {
    const manifest = parseAssetManifest({
      ...valid,
      assets: { ...valid.assets, "area-chapel": { ...entry, triangles: -1 } },
    });
    expect(Object.keys(manifest.assets)).toEqual(["area-nave", "prop-pew"]);
  });

  it("ignores unknown keys on the manifest and on an entry", () => {
    const manifest = parseAssetManifest({
      ...valid,
      extra: true,
      assets: { "prop-pew": { ...entry, class: "prop", surprise: 1 } },
    });
    expect(manifest.assets["prop-pew"]).toEqual({ ...entry, class: "prop" });
  });

  it("refuses a URL that leaves the origin", () => {
    const manifest = parseAssetManifest({
      v: 1,
      assets: {
        a: { ...entry, url: "https://cdn.example.com/a.glb" },
        b: { ...entry, url: "//cdn.example.com/b.glb" },
        c: { ...entry, lightmap: { url: "https://cdn.example.com/c.ktx2", intensity: 1 } },
        d: entry,
      },
      decoders: { draco: "https://www.gstatic.com/draco/", basis: "//x.example/basis/" },
    });
    expect(Object.keys(manifest.assets)).toEqual(["d"]);
    expect(manifest.decoders.draco).toBe(DEFAULT_DRACO_DECODER_PATH);
    expect(manifest.decoders.basis).toBe(DEFAULT_BASIS_TRANSCODER_PATH);
  });

  it("refuses asset names that are not kebab-case", () => {
    const manifest = parseAssetManifest({ v: 1, assets: { "Area Nave": entry, "../x": entry } });
    expect(manifest.assets).toEqual({});
  });

  it("ends a decoder path with a slash", () => {
    const manifest = parseAssetManifest({
      ...valid,
      decoders: { draco: "/d/draco", basis: "/d/b" },
    });
    expect(manifest.decoders).toEqual({ draco: "/d/draco/", basis: "/d/b/" });
  });
});
