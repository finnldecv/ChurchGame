import { writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { Document, NodeIO, getBounds } from "@gltf-transform/core";
import { ALL_EXTENSIONS, KHRMaterialsUnlit } from "@gltf-transform/extensions";
import sharp from "sharp";
import { afterEach, describe, expect, it } from "vitest";
import { hexToRgb, PALETTE } from "../../../apps/client/src/game/scenes/palette";
import { cleanTempDirs, tempDir } from "../testSupport";
import { convertRecipe, outputPath } from "./convert";
import type { Recipe } from "./types";

afterEach(cleanTempDirs);

const io = () => new NodeIO().registerExtensions(ALL_EXTENSIONS);

/** A quad in the XY plane facing +z, from (0,0,0) to (1,2,0), with one material or a colormap UV. */
async function fixture(
  dir: string,
  file: string,
  look: { material: string } | { colormap: string },
): Promise<void> {
  const document = new Document();
  const buffer = document.createBuffer();
  const attribute = (type: "VEC2" | "VEC3", data: number[]) =>
    document.createAccessor().setType(type).setArray(new Float32Array(data)).setBuffer(buffer);
  const material = document.createMaterial("material" in look ? look.material : "colormap");
  material.setExtension(
    "KHR_materials_unlit",
    document.createExtension(KHRMaterialsUnlit).createUnlit(),
  );
  const primitive = document
    .createPrimitive()
    .setMaterial(material)
    .setAttribute("POSITION", attribute("VEC3", [0, 0, 0, 1, 0, 0, 1, 2, 0, 0, 2, 0]))
    .setAttribute("NORMAL", attribute("VEC3", [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]))
    .setIndices(
      document
        .createAccessor()
        .setType("SCALAR")
        .setArray(new Uint16Array([0, 1, 2, 0, 2, 3]))
        .setBuffer(buffer),
    );
  if ("colormap" in look) {
    const [r, g, b] = hexToRgb(look.colormap);
    const png = await sharp({
      create: { width: 4, height: 4, channels: 3, background: { r, g, b } },
    })
      .png()
      .toBuffer();
    material.setBaseColorTexture(
      document.createTexture("colormap").setImage(new Uint8Array(png)).setMimeType("image/png"),
    );
    primitive.setAttribute(
      "TEXCOORD_0",
      attribute("VEC2", [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5]),
    );
  }
  const mesh = document.createMesh("m").addPrimitive(primitive);
  document.createScene().addChild(document.createNode("n").setMesh(mesh));
  const target = path.join(dir, file);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, await io().writeBinary(document));
}

const linear = (channel: number) => {
  const c = channel / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

function recipe(colors: Record<string, "woodWarm" | "stoneLow">, piece = "f/quad.glb"): Recipe {
  return {
    output: "prop/prop-x.glb",
    meshes: [
      {
        name: "prop-x",
        parts: [{ piece, size: [2, 4, 0], at: [0, 0, 0], colors }],
      },
    ],
    empties: [{ name: "seat_surface", at: [0, 0.45, 0] }],
  };
}

async function firstColor(bytes: Uint8Array): Promise<number[]> {
  const document = await io().readBinary(bytes);
  const primitive = document.getRoot().listMeshes()[0]!.listPrimitives()[0]!;
  return primitive.getAttribute("COLOR_0")!.getElement(0, []);
}

describe("convertRecipe", () => {
  it("maps a material color to its palette swatch as linear vertex color", async () => {
    const dir = await tempDir();
    await fixture(dir, "f/quad.glb", { material: "wood" });
    const color = await firstColor(await convertRecipe(recipe({ wood: "woodWarm" }), dir));
    const want = hexToRgb(PALETTE.woodWarm).map(linear);
    want.forEach((value, i) => expect(color[i]).toBeCloseTo(value, 4));
  });

  it("samples a colormap at the UV and maps the color family", async () => {
    const dir = await tempDir();
    await fixture(dir, "f/quad.glb", { colormap: "#adb5d9" });
    const color = await firstColor(await convertRecipe(recipe({ townStone: "stoneLow" }), dir));
    const want = hexToRgb(PALETTE.stoneLow).map(linear);
    want.forEach((value, i) => expect(color[i]).toBeCloseTo(value, 4));
  });

  it("writes one mesh, one lit material, no texture and keeps the seat node", async () => {
    const dir = await tempDir();
    await fixture(dir, "f/quad.glb", { material: "wood" });
    const two = recipe({ wood: "woodWarm" });
    two.meshes[0]!.parts.push({ box: [1, 1, 1], at: [0, 0, 0], color: "stoneLow" });
    const document = await io().readBinary(await convertRecipe(two, dir));
    const root = document.getRoot();
    expect(root.listMeshes()).toHaveLength(1);
    expect(root.listMeshes()[0]!.listPrimitives()).toHaveLength(1);
    expect(root.listMaterials()).toHaveLength(1);
    expect(root.listTextures()).toHaveLength(0);
    expect(root.listExtensionsUsed()).toHaveLength(0);
    expect(root.listMaterials()[0]!.getRoughnessFactor()).toBeGreaterThanOrEqual(0.7);
    expect(root.listMaterials()[0]!.getMetallicFactor()).toBe(0);
    const seat = root.listNodes().find((node) => node.getName() === "seat_surface")!;
    expect(seat.getTranslation()[1]).toBeCloseTo(0.45);
    expect(seat.getMesh()).toBeNull();
  });

  it("fits a piece to its size with the pivot at the floor center of `at`", async () => {
    const dir = await tempDir();
    await fixture(dir, "f/quad.glb", { material: "wood" });
    const moved = recipe({ wood: "woodWarm" });
    moved.meshes[0]!.parts = [
      {
        piece: "f/quad.glb",
        size: [2, 4, 0],
        at: [10, 1, 5],
        rotY: Math.PI / 2,
        colors: { wood: "woodWarm" },
      },
    ];
    const document = await io().readBinary(await convertRecipe(moved, dir));
    const bounds = getBounds(document.getRoot().listScenes()[0]!);
    expect(bounds.min[0]).toBeCloseTo(10);
    expect(bounds.max[0]).toBeCloseTo(10);
    expect(bounds.min[1]).toBeCloseTo(1);
    expect(bounds.max[1]).toBeCloseTo(5);
    expect(bounds.min[2]).toBeCloseTo(4);
    expect(bounds.max[2]).toBeCloseTo(6);
    const normal = document.getRoot().listMeshes()[0]!.listPrimitives()[0]!.getAttribute("NORMAL")!;
    expect(normal.getElement(0, [])[0]).toBeCloseTo(1);
  });

  it("gives the same bytes twice", async () => {
    const dir = await tempDir();
    await fixture(dir, "f/quad.glb", { material: "wood" });
    const first = await convertRecipe(recipe({ wood: "woodWarm" }), dir);
    const second = await convertRecipe(recipe({ wood: "woodWarm" }), dir);
    expect(Buffer.from(first).equals(Buffer.from(second))).toBe(true);
  });

  it("fails with the name of an unknown material color", async () => {
    const dir = await tempDir();
    await fixture(dir, "f/quad.glb", { material: "mystery" });
    await expect(convertRecipe(recipe({ wood: "woodWarm" }), dir)).rejects.toThrow(/mystery/);
  });

  it("fails with the value of an unknown colormap color", async () => {
    const dir = await tempDir();
    await fixture(dir, "f/quad.glb", { colormap: "#ff00ff" });
    await expect(convertRecipe(recipe({ townStone: "stoneLow" }), dir)).rejects.toThrow(/#ff00ff/);
  });

  it("fails with the name of a missing piece", async () => {
    const dir = await tempDir();
    await expect(convertRecipe(recipe({ wood: "woodWarm" }, "f/gone.glb"), dir)).rejects.toThrow(
      /f\/gone\.glb/,
    );
  });

  it("refuses a source outside the kits folder", async () => {
    const dir = await tempDir();
    await expect(convertRecipe(recipe({ wood: "woodWarm" }, "../quad.glb"), dir)).rejects.toThrow(
      /outside/,
    );
  });

  it("refuses an output outside the export folder", () => {
    expect(() => outputPath("C:/repo/assets-src/export", "../../x.glb")).toThrow(/outside/);
    expect(outputPath("C:/repo/assets-src/export", "prop/prop-x.glb")).toContain("prop-x.glb");
  });
});

describe("trim", () => {
  it("recolors only the triangles that lie wholly above the given height", async () => {
    const dir = await tempDir();
    const two: Recipe = {
      output: "prop/prop-x.glb",
      meshes: [
        {
          name: "prop-x",
          parts: [
            { box: [1, 1, 1], at: [0, 0, 0], color: "woodWarm" },
            { box: [1, 1, 1], at: [0, 2, 0], color: "woodWarm" },
          ],
        },
      ],
      trim: { above: 1.5, color: "woodDark" },
    };
    const document = await io().readBinary(await convertRecipe(two, dir));
    const primitive = document.getRoot().listMeshes()[0]!.listPrimitives()[0]!;
    const color = primitive.getAttribute("COLOR_0")!;
    const want = (name: "woodWarm" | "woodDark") => linear(hexToRgb(PALETTE[name])[0]);
    expect(color.getElement(0, [])[0]).toBeCloseTo(want("woodWarm"), 4);
    expect(color.getElement(color.getCount() - 1, [])[0]).toBeCloseTo(want("woodDark"), 4);
  });
});
