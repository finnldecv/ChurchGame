import { randomBytes } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { checkAssets, checkReport, type Violation } from "./check";
import { CLASS_LIMITS, INITIAL_DOWNLOAD_LIMIT_BYTES } from "./classes";
import { makeAvatarGlb, makeModelGlb } from "./fixtures";
import type { GlbReport } from "./report";
import { buildFixtureSet, cleanTempDirs, tempDir, type BuiltSet } from "./testSupport";

afterEach(cleanTempDirs);

async function goodSources(): Promise<Record<string, Uint8Array>> {
  return {
    "area/area-courtyard.glb": await makeModelGlb("area-courtyard", {
      textureSize: 256,
      floor: [30, 30],
    }),
    "prop/prop-box.glb": await makeModelGlb("prop-box", { textureSize: 128, collider: true }),
    "avatar/avatar-base.glb": await makeAvatarGlb(),
  };
}

const run = (set: BuiltSet, distDir: string | null = null) =>
  checkAssets({ publicDir: set.publicDir, distDir });

const messages = (violations: Violation[]) =>
  violations.map((v) => `${v.file}: ${v.message}`).join("\n");

function report(overrides: Partial<GlbReport> = {}): GlbReport {
  return {
    bytes: 1000,
    triangles: 100,
    materials: 1,
    textures: [],
    extensionsUsed: ["KHR_draco_mesh_compression"],
    clips: [],
    meshCount: 1,
    ...overrides,
  };
}
const entry = (
  assetClass: "area" | "prop" | "decor" | "avatar" | "fx",
  over: Partial<GlbReport> = {},
) => ({
  url: "/assets/models/x.00000000.glb",
  bytes: over.bytes ?? 1000,
  triangles: over.triangles ?? 100,
  class: assetClass,
  group: "stream" as const,
});

const avatarReport = (textures: [number, number][], over: Partial<GlbReport> = {}) =>
  report({
    textures: textures.map(([width, height]) => ({
      name: "atlas",
      mimeType: "image/ktx2",
      width,
      height,
    })),
    extensionsUsed: ["KHR_draco_mesh_compression", "KHR_texture_basisu"],
    ...over,
  });

describe("checkReport (one file against its class)", () => {
  it("passes a file inside its limits", () => {
    expect(checkReport("x.glb", entry("prop"), report())).toEqual([]);
  });

  it("fails triangles, materials and bytes over the limit, naming the limit", () => {
    const over = report({
      triangles: CLASS_LIMITS.prop.maxTriangles + 1,
      materials: 2,
      bytes: CLASS_LIMITS.prop.maxBytes + 1,
    });
    const text = messages(checkReport("models/prop-x.glb", entry("prop", over), over));
    expect(text).toContain("models/prop-x.glb");
    expect(text).toMatch(/10001 triangles is over the class "prop" limit of 10000/);
    expect(text).toMatch(/2 materials is over the class "prop" limit of 1/);
    expect(text).toMatch(/KB is over the class "prop" limit of 500\.0 KB/);
  });

  it("fails a 2048 texture and a texture that is not KTX2", () => {
    const bad = report({
      textures: [{ name: "atlas", mimeType: "image/png", width: 2048, height: 2048 }],
      extensionsUsed: ["KHR_draco_mesh_compression"],
    });
    const text = messages(checkReport("a.glb", entry("prop"), bad));
    expect(text).toMatch(/"atlas" is 2048x2048, the class "prop" limit is 1024x1024/);
    expect(text).toMatch(/"atlas" is image\/png, not KTX2/);
    expect(text).toMatch(/KHR_texture_basisu is missing/);
  });

  it("fails missing Draco and a manifest that disagrees with the file", () => {
    const bad = report({ extensionsUsed: [] });
    const text = messages(checkReport("a.glb", { ...entry("prop"), bytes: 5, triangles: 7 }, bad));
    expect(text).toMatch(/not Draco-compressed/);
    expect(text).toMatch(/manifest says 5 bytes, the file has 1000/);
    expect(text).toMatch(/manifest says 7 triangles, the file has 100/);
  });

  it("leaves the avatar's triangles and materials to its contract", () => {
    const rigged = avatarReport([[512, 512]], { triangles: 9000, materials: 3 });
    expect(checkReport("a.glb", entry("avatar", rigged), rigged)).toEqual([]);
  });

  it.each([
    [256, 256],
    [512, 256],
    [256, 512],
    [1024, 1024],
  ])("fails a %ix%i avatar atlas, naming the file and both sizes", (width, height) => {
    const bad = avatarReport([[width, height]]);
    expect(checkReport("models/avatar-base.glb", entry("avatar"), bad)).toEqual([
      {
        file: "models/avatar-base.glb",
        message: `texture "atlas" is ${width}x${height}, the avatar atlas must be 512x512`,
      },
    ]);
  });

  it("fails an avatar with no texture", () => {
    expect(checkReport("models/avatar-base.glb", entry("avatar"), avatarReport([]))).toEqual([
      {
        file: "models/avatar-base.glb",
        message: "has no texture, the avatar atlas must be 512x512",
      },
    ]);
  });

  it("says the size is unknown when it cannot be read", () => {
    const bad = avatarReport([[512, 512]]);
    bad.textures = [{ ...bad.textures[0]!, width: null, height: null }];
    expect(messages(checkReport("a.glb", entry("avatar"), bad))).toContain(
      'texture "atlas" is unknown size, the avatar atlas must be 512x512',
    );
  });

  it("passes a 512x512 avatar atlas", () => {
    expect(checkReport("a.glb", entry("avatar"), avatarReport([[512, 512]]))).toEqual([]);
  });
});

describe("checkAssets (a built set)", () => {
  it("passes a good set and says the initial rule was skipped without a dist folder", async () => {
    const result = await run(await buildFixtureSet(await goodSources()));
    expect(messages(result.violations)).toBe("");
    expect(result.assetCount).toBe(3);
    expect(result.notes.join()).toMatch(/dist is missing/);
    expect(result.initial).toBeNull();
  });

  it("passes an empty set (decoders and manifest only)", async () => {
    const result = await run(await buildFixtureSet({}));
    expect(result.violations).toEqual([]);
  });

  it("reports an avatar with 6k triangles", async () => {
    const set = await buildFixtureSet({
      "avatar/avatar-base.glb": await makeAvatarGlb({ bodyTriangles: 6000 }),
    });
    const text = messages((await run(set)).violations);
    expect(text).toMatch(/avatar-base\.[0-9a-f]{8}\.glb: .*6001 triangles, at most 5000/);
  });

  it("reports a missing clip and an extra material by file", async () => {
    const set = await buildFixtureSet({
      "avatar/avatar-base.glb": await makeAvatarGlb({ omitClips: ["bow"], extraMaterial: true }),
    });
    const text = messages((await run(set)).violations);
    expect(text).toMatch(/missing animation clip: bow/);
    expect(text).toMatch(/2 materials, exactly 1/);
    expect(text).toContain("avatar-base.");
  });

  it("reports an avatar with a 256x256 atlas by file", async () => {
    const set = await buildFixtureSet({
      "avatar/avatar-base.glb": await makeAvatarGlb({ atlasSize: 256 }),
    });
    expect(messages((await run(set)).violations)).toMatch(
      /avatar-base\.[0-9a-f]{8}\.glb: texture "avatar-atlas" is 256x256, the avatar atlas must be 512x512/,
    );
  });

  it("reports an avatar without the outfit mask attribute", async () => {
    const set = await buildFixtureSet({
      "avatar/avatar-base.glb": await makeAvatarGlb({ omitMask: true }),
    });
    expect(messages((await run(set)).violations)).toMatch(/without the _OUTFIT_MASK attribute/);
  });

  it("reports a missing decoder", async () => {
    const set = await buildFixtureSet(await goodSources());
    await rm(path.join(set.assetsDir, "decoders/basis/basis_transcoder.wasm"));
    const text = messages((await run(set)).violations);
    expect(text).toContain("decoders/basis/basis_transcoder.wasm: decoder file is missing");
  });

  it("reports a file that is not in the manifest, and the reverse", async () => {
    const set = await buildFixtureSet(await goodSources());
    await writeFile(path.join(set.assetsDir, "models/prop-extra.deadbeef.glb"), new Uint8Array(8));
    const url = set.result.manifest.assets["prop-box"]!.url;
    await rm(path.join(set.publicDir, url));
    const text = messages((await run(set)).violations);
    expect(text).toContain("models/prop-extra.deadbeef.glb: is not in the manifest");
    expect(text).toMatch(/prop-box\.[0-9a-f]{8}\.glb: is in the manifest \(prop-box\) but missing/);
  });

  it("reports a missing manifest and an unreadable model", async () => {
    const set = await buildFixtureSet(await goodSources());
    const url = set.result.manifest.assets["prop-box"]!.url;
    await writeFile(path.join(set.publicDir, url), new Uint8Array(64));
    expect(messages((await run(set)).violations)).toMatch(/cannot be read: not a GLB/);
    await rm(path.join(set.assetsDir, "manifest.json"));
    expect(messages((await run(set)).violations)).toContain("manifest.json: is missing");
  });

  it("reports a model that does not fit the shared layout", async () => {
    const set = await buildFixtureSet({
      "prop/prop-pew.glb": await makeModelGlb("prop-pew", { height: 1 }),
    });
    expect(messages((await run(set)).violations)).toMatch(/prop-pew\.[0-9a-f]{8}\.glb: prop-pew:/);
  });

  describe("initial download", () => {
    async function makeDist(js: Uint8Array): Promise<string> {
      const dist = await tempDir();
      await mkdir(path.join(dist, "assets/decoders/draco"), { recursive: true });
      await writeFile(path.join(dist, "assets/index-abc.js"), js);
      await writeFile(path.join(dist, "assets/index-abc.css"), "body{color:red}");
      // A copy of a public decoder must not be counted as app JS.
      await writeFile(path.join(dist, "assets/decoders/draco/draco_decoder.js"), randomBytes(5000));
      return dist;
    }

    it("sums the initial group, the decoders and the gzip JS and CSS, and passes with margin", async () => {
      const set = await buildFixtureSet(await goodSources());
      const result = await run(set, await makeDist(Buffer.from("console.log(1);".repeat(1000))));
      expect(result.violations).toEqual([]);
      const initial = result.initial!;
      expect(initial.models).toBe(set.result.manifest.assets["area-courtyard"]!.bytes);
      expect(initial.decoders).toBeGreaterThan(0);
      expect(initial.js).toBeLessThan(500);
      expect(initial.total).toBe(initial.models + initial.decoders + initial.js + initial.css);
      expect(initial.total).toBeLessThan(INITIAL_DOWNLOAD_LIMIT_BYTES);
    });

    it("fails when the sum is over 15 MB", async () => {
      const set = await buildFixtureSet(await goodSources());
      const result = await run(set, await makeDist(randomBytes(INITIAL_DOWNLOAD_LIMIT_BYTES)));
      expect(messages(result.violations)).toMatch(
        /initial download: .* is over the limit of 15000\.0 KB/,
      );
    });
  });
});
