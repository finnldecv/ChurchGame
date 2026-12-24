import { Mesh, Texture, type Group, type MeshStandardMaterial } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { describe, expect, it } from "vitest";
import { applyLightmap } from "./applyLightmap";
import { buildBoxGlb, type BoxGlbOptions } from "./glbFixture";
import { collectModelParts } from "./instanceMatrices";
import { prepareModel } from "./prepareModel";

async function load(options: BoxGlbOptions): Promise<Group> {
  const bytes = buildBoxGlb(options);
  const buffer = bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength,
  ) as ArrayBuffer;
  const gltf = await new GLTFLoader().parseAsync(buffer, "");
  return gltf.scene;
}

describe("a fixture GLB through the real GLTFLoader", () => {
  it("loads, and the model is made ready to draw", async () => {
    const scene = await load({
      name: "floor",
      extraBoxes: [{ name: "floor_collider", size: [1, 1, 1], center: [0, 0, 0] }],
    });
    prepareModel(scene);
    const meshes: Mesh[] = [];
    scene.traverse((o) => o instanceof Mesh && meshes.push(o));
    const floor = meshes.find((m) => m.name === "floor")!;
    const collider = meshes.find((m) => m.name === "floor_collider")!;
    // A thin floor that casts would shadow itself in stripes; the grey-box floor casts none either.
    expect(floor.castShadow).toBe(false);
    expect(floor.receiveShadow).toBe(true);
    expect(collider.visible).toBe(false);
    expect(collectModelParts(scene).map((p) => p.name)).toEqual(["floor"]);
  });

  it("takes a lightmap on a mesh with uv1 and warns about one without", async () => {
    const lit = await load({ name: "lit", withUv1: true });
    const texture = new Texture();
    expect(applyLightmap(lit, texture, 1.2)).toEqual({ applied: 1, skipped: [] });
    const mesh = lit.getObjectByName("lit") as Mesh;
    expect((mesh.material as MeshStandardMaterial).lightMap).toBe(texture);
    expect(texture.channel).toBe(1);

    const bare = await load({ name: "bare" });
    expect(applyLightmap(bare, new Texture(), 1)).toEqual({ applied: 0, skipped: ["bare"] });
  });
});
