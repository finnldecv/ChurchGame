import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { assetManifestSchema } from "@church/shared";
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildAssets, isInside } from "./build";
import { makeAvatarGlb, makeModelGlb } from "./fixtures";
import { ToktxMissingError } from "./ktx2";
import { createIo } from "./optimize";
import { readGlbChunks, reportGlb } from "./report";
import { buildFixtureSet, cleanTempDirs, tempDir } from "./testSupport";

afterEach(async () => {
  vi.unstubAllEnvs();
  await cleanTempDirs();
});

async function sourceSet(): Promise<Record<string, Uint8Array>> {
  return {
    "prop/prop-box.glb": await makeModelGlb("prop-box", { triangles: 2000, textureSize: 1024 }),
    "area/area-testyard.glb": await makeModelGlb("area-testyard", {
      secondUv: true,
      triangles: 300,
    }),
    "avatar/avatar-base.glb": await makeAvatarGlb({ bodyTriangles: 1200 }),
  };
}

async function allFiles(dir: string, base = dir): Promise<Map<string, Buffer>> {
  const found = new Map<string, Buffer>();
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      for (const [k, v] of await allFiles(full, base)) found.set(k, v);
    } else {
      found.set(path.relative(base, full).replaceAll("\\", "/"), await readFile(full));
    }
  }
  return found;
}

describe("buildAssets", () => {
  it("writes Draco and KTX2 files, smaller than the input, a valid manifest and the decoders", async () => {
    const sources = await sourceSet();
    const set = await buildFixtureSet(sources);
    const manifest = assetManifestSchema.parse(
      JSON.parse(await readFile(path.join(set.assetsDir, "manifest.json"), "utf8")),
    );
    expect(Object.keys(manifest.assets)).toEqual(["area-testyard", "avatar-base", "prop-box"]);
    for (const [relative, input] of Object.entries(sources)) {
      const name = path.basename(relative, ".glb");
      const entry = manifest.assets[name]!;
      const shipped = new Uint8Array(await readFile(path.join(set.publicDir, entry.url)));
      const report = reportGlb(shipped);
      expect(report.extensionsUsed).toContain("KHR_draco_mesh_compression");
      expect(shipped.length).toBeLessThan(input.length);
      expect(entry.bytes).toBe(shipped.length);
      expect(entry.triangles).toBe(report.triangles);
      expect(entry.url).toMatch(new RegExp(`^/assets/models/${name}\\.[0-9a-f]{8}\\.glb$`));
    }
    const prop = reportGlb(
      new Uint8Array(await readFile(path.join(set.publicDir, manifest.assets["prop-box"]!.url))),
    );
    expect(prop.extensionsUsed).toContain("KHR_texture_basisu");
    expect(prop.textures[0]).toMatchObject({ mimeType: "image/ktx2", width: 1024, height: 1024 });
    for (const file of [
      "decoders/draco/draco_decoder.js",
      "decoders/draco/draco_decoder.wasm",
      "decoders/draco/draco_wasm_wrapper.js",
      "decoders/basis/basis_transcoder.js",
      "decoders/basis/basis_transcoder.wasm",
    ]) {
      expect(existsSync(path.join(set.assetsDir, file)), file).toBe(true);
    }
  });

  it("gives the same bytes and the same manifest when run twice", async () => {
    const sources = await sourceSet();
    const first = await buildFixtureSet(sources);
    const second = await buildFixtureSet(sources);
    const a = await allFiles(first.assetsDir);
    const b = await allFiles(second.assetsDir);
    expect([...a.keys()]).toEqual([...b.keys()]);
    for (const [file, bytes] of a) expect(bytes.equals(b.get(file)!), file).toBe(true);
    const manifest = a.get("manifest.json")!.toString("utf8");
    expect(manifest).not.toMatch(/\d{4}-\d{2}-\d{2}T/);
    expect(Object.keys(JSON.parse(manifest).assets)).toEqual([
      "area-testyard",
      "avatar-base",
      "prop-box",
    ]);
  });

  it("resizes textures to the class size, never upscales and fixes non-power-of-two", async () => {
    const set = await buildFixtureSet({
      "prop/prop-big.glb": await makeModelGlb("prop-big", { textureSize: 2048 }),
      "prop/prop-small.glb": await makeModelGlb("prop-small", { textureSize: 100 }),
      "avatar/avatar-base.glb": await makeAvatarGlb({ atlasSize: 1024 }),
      "fx/fx-glow.glb": await makeModelGlb("fx-glow", { textureSize: 512 }),
    });
    const sizeOf = async (name: string) => {
      const entry = set.result.manifest.assets[name]!;
      const t = reportGlb(new Uint8Array(await readFile(path.join(set.publicDir, entry.url))))
        .textures[0]!;
      return [t.width, t.height];
    };
    expect(await sizeOf("prop-big")).toEqual([1024, 1024]);
    expect(await sizeOf("prop-small")).toEqual([64, 64]);
    expect(await sizeOf("avatar-base")).toEqual([512, 512]);
    expect(await sizeOf("fx-glow")).toEqual([256, 256]);
  });

  it("keeps the avatar's joints, weights, clips and the custom mask attribute through Draco", async () => {
    const input = await makeAvatarGlb({ bodyTriangles: 60 });
    const set = await buildFixtureSet({ "avatar/avatar-base.glb": input });
    const shipped = await readFile(
      path.join(set.publicDir, set.result.manifest.assets["avatar-base"]!.url),
    );
    const io = await createIo();
    const before = await io.readBinary(input);
    const after = await io.readBinary(new Uint8Array(shipped));
    expect(
      after
        .getRoot()
        .listAnimations()
        .map((a) => a.getName())
        .sort(),
    ).toEqual(
      before
        .getRoot()
        .listAnimations()
        .map((a) => a.getName())
        .sort(),
    );
    expect(after.getRoot().listSkins()[0]!.listJoints()).toHaveLength(2);
    const pick = (doc: typeof before, mesh: string) =>
      // Dedup may merge identical meshes, so look the mesh up through its node (the game does too).
      doc
        .getRoot()
        .listNodes()
        .find((n) => n.getName() === mesh)!
        .getMesh()!
        .listPrimitives()[0]!;
    for (const mesh of ["avatar-body", "outfit_1", "outfit_3"]) {
      const was = pick(before, mesh);
      const now = pick(after, mesh);
      expect(now.getAttribute("_OUTFIT_MASK"), `${mesh} mask`).not.toBeNull();
      expect(now.getAttribute("JOINTS_0"), `${mesh} joints`).not.toBeNull();
      // Weld may reorder vertices; compare the sets of values.
      const sorted = (a: ArrayLike<number> | null | undefined) => Array.from(a ?? []).sort();
      expect(sorted(now.getAttribute("JOINTS_0")!.getArray())).toEqual(
        sorted(was.getAttribute("JOINTS_0")!.getArray()),
      );
      const maskNow = now.getAttribute("_OUTFIT_MASK")!.getArray()!;
      const maskWas = was.getAttribute("_OUTFIT_MASK")!.getArray()!;
      expect(Math.max(...maskNow)).toBeCloseTo(Math.max(...maskWas), 2);
      expect(Math.min(...maskNow)).toBeCloseTo(Math.min(...maskWas), 2);
      const weights = now.getAttribute("WEIGHTS_0")!.getArray()!;
      for (let v = 0; v < weights.length; v += 4) {
        expect(weights[v]! + weights[v + 1]! + weights[v + 2]! + weights[v + 3]!).toBeCloseTo(1, 2);
      }
    }
    expect(set.result.manifest.assets["avatar-base"]!.class).toBe("avatar");
  });

  it("keeps the second UV set, empty marker nodes and collider meshes", async () => {
    const set = await buildFixtureSet({
      "area/area-testyard.glb": await makeModelGlb("area-testyard", { secondUv: true }),
      "prop/prop-bench.glb": await makeModelGlb("prop-bench", {
        markerNode: "seat_surface",
        collider: true,
      }),
    });
    const io = await createIo();
    const read = async (name: string) =>
      io.readBinary(
        new Uint8Array(
          await readFile(path.join(set.publicDir, set.result.manifest.assets[name]!.url)),
        ),
      );
    const area = await read("area-testyard");
    expect(
      area.getRoot().listMeshes()[0]!.listPrimitives()[0]!.getAttribute("TEXCOORD_1"),
    ).not.toBeNull();
    const bench = await read("prop-bench");
    const names = bench
      .getRoot()
      .listNodes()
      .map((n) => n.getName());
    expect(names).toContain("seat_surface");
    expect(names).toContain("prop-bench_collider");
  });

  it("removes old hashed files of the same name and files of sources that are gone", async () => {
    const root = await tempDir();
    const first = await buildFixtureSet(
      {
        "prop/prop-box.glb": await makeModelGlb("prop-box", { triangles: 100 }),
        "prop/prop-old.glb": await makeModelGlb("prop-old"),
      },
      root,
    );
    const oldUrl = first.result.manifest.assets["prop-box"]!.url;
    await mkdir(path.join(root, "src/prop"), { recursive: true });
    await writeFile(
      path.join(root, "src/prop/prop-box.glb"),
      await makeModelGlb("prop-box", { triangles: 300 }),
    );
    await (await import("node:fs/promises")).rm(path.join(root, "src/prop/prop-old.glb"));
    const second = await buildFixtureSet({}, root);
    const models = await readdir(path.join(second.assetsDir, "models"));
    expect(models).toHaveLength(1);
    expect(`/assets/models/${models[0]}`).toBe(second.result.manifest.assets["prop-box"]!.url);
    expect(second.result.manifest.assets["prop-box"]!.url).not.toBe(oldUrl);
    expect(second.result.removed).toHaveLength(2);
  });

  it("puts the courtyard in the initial group", async () => {
    const set = await buildFixtureSet({
      "area/area-courtyard.glb": await makeModelGlb("area-courtyard"),
      "area/area-nave.glb": await makeModelGlb("area-nave"),
    });
    expect(set.result.manifest.assets["area-courtyard"]!.group).toBe("initial");
    expect(set.result.manifest.assets["area-nave"]!.group).toBe("stream");
  });

  it("refuses an unknown class folder and writes nothing", async () => {
    const root = await tempDir();
    await expect(
      buildFixtureSet({ "monster/monster-big.glb": await makeModelGlb("monster-big") }, root),
    ).rejects.toThrow(/unknown asset class folder/);
    expect(existsSync(path.join(root, "out"))).toBe(false);
  });

  it("stops with an install message and writes nothing when toktx is missing", async () => {
    const root = await tempDir();
    const sourceDir = path.join(root, "src/prop");
    await mkdir(sourceDir, { recursive: true });
    await writeFile(
      path.join(sourceDir, "prop-box.glb"),
      await makeModelGlb("prop-box", { textureSize: 64 }),
    );
    vi.stubEnv("PATH", "");
    vi.stubEnv("Path", "");
    const outputDir = path.join(root, "out/assets");
    const attempt = buildAssets({ sourceDir: path.join(root, "src"), outputDir });
    await expect(attempt).rejects.toThrow(ToktxMissingError);
    await expect(attempt).rejects.toThrow(/Install it from/);
    expect(existsSync(path.join(root, "out"))).toBe(false);
  });

  it("does not need toktx for a set with no textures", async () => {
    const root = await tempDir();
    const sourceDir = path.join(root, "src/prop");
    await mkdir(sourceDir, { recursive: true });
    await writeFile(path.join(sourceDir, "prop-box.glb"), await makeModelGlb("prop-box"));
    vi.stubEnv("PATH", "");
    vi.stubEnv("Path", "");
    const result = await buildAssets({
      sourceDir: path.join(root, "src"),
      outputDir: path.join(root, "out/assets"),
    });
    expect(Object.keys(result.manifest.assets)).toEqual(["prop-box"]);
  });

  it("writes only the decoders and an empty manifest when there are no sources", async () => {
    const set = await buildFixtureSet({});
    expect(set.result.manifest.assets).toEqual({});
    expect(existsSync(path.join(set.assetsDir, "decoders/basis/basis_transcoder.wasm"))).toBe(true);
  });

  it("reads each GLB it ships (no truncated chunks)", async () => {
    const set = await buildFixtureSet(await sourceSet());
    for (const entry of Object.values(set.result.manifest.assets)) {
      const bytes = new Uint8Array(await readFile(path.join(set.publicDir, entry.url)));
      expect(() => readGlbChunks(bytes)).not.toThrow();
    }
  });
});

describe("isInside", () => {
  it("accepts a path under the folder and refuses the folder, a sibling and a traversal", () => {
    const parent = path.resolve("/a/b");
    expect(isInside(parent, path.join(parent, "c/d.glb"))).toBe(true);
    expect(isInside(parent, parent)).toBe(false);
    expect(isInside(parent, path.resolve("/a/bc/d"))).toBe(false);
    expect(isInside(parent, path.join(parent, "../x"))).toBe(false);
  });
});
