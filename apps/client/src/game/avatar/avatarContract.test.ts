import { describe, expect, it } from "vitest";
import { CLIP_NAMES } from "./avatarClips";
import {
  AVATAR_LIMITS,
  checkAvatarJson,
  checkAvatarScene,
  type AvatarGltfJson,
} from "./avatarContract";
import { buildFixtureAvatar } from "./avatarFixture";
import { OUTFIT_MASK_GLTF_ATTRIBUTE, OUTFIT_MESH_NAMES } from "./outfitMaterial";

function goodJson(): AvatarGltfJson {
  // Mesh 0 is the body, meshes 1 to 3 the outfit styles. Accessor 0/1: body, 2/3: each style.
  return {
    nodes: [
      { name: "avatar-body", skin: 0, mesh: 0 },
      ...OUTFIT_MESH_NAMES.map((name, i) => ({ name, skin: 0, mesh: i + 1 })),
    ],
    skins: [{ joints: Array.from({ length: 24 }, (_, i) => i) }],
    meshes: [
      { primitives: [{ indices: 1, attributes: { POSITION: 0 } }] },
      ...OUTFIT_MESH_NAMES.map(() => ({
        primitives: [{ indices: 3, attributes: { POSITION: 2, [OUTFIT_MASK_GLTF_ATTRIBUTE]: 4 } }],
      })),
    ],
    accessors: [
      { count: 3000 },
      { count: 6000 },
      { count: 3000 },
      { count: 6000 },
      { count: 3000 },
    ],
    materials: [{}],
    animations: CLIP_NAMES.map((name) => ({ name })),
  };
}

describe("checkAvatarJson", () => {
  it("accepts a model that follows the contract", () => {
    expect(checkAvatarJson(goodJson())).toEqual([]);
  });

  it("names every missing clip", () => {
    const json = goodJson();
    json.animations = json.animations!.filter((a) => a.name !== "pray" && a.name !== "sit");
    expect(checkAvatarJson(json)).toEqual(["missing animation clips: sit, pray"]);
  });

  it("refuses too many bones, triangles or materials", () => {
    const json = goodJson();
    json.skins = [{ joints: Array.from({ length: AVATAR_LIMITS.maxBones + 1 }, (_, i) => i) }];
    json.accessors![1] = { count: (AVATAR_LIMITS.maxTriangles + 1) * 3 };
    json.materials = [{}, {}];
    const problems = checkAvatarJson(json).join("|");
    expect(problems).toContain("31 bones");
    expect(problems).toContain("7001 triangles");
    expect(problems).toContain("2 materials");
  });

  it("counts the body plus one style, not every style", () => {
    // 2000 + 2000 triangles: fine, though all four meshes together are 8000.
    expect(checkAvatarJson(goodJson())).toEqual([]);
  });

  it("names a missing outfit mesh", () => {
    const json = goodJson();
    json.nodes = json.nodes!.filter((node) => node.name !== "outfit_2");
    expect(checkAvatarJson(json)).toEqual(["missing outfit mesh: outfit_2"]);
  });

  it("needs the outfit mask on every outfit mesh", () => {
    const json = goodJson();
    delete json.meshes![2]!.primitives![0]!.attributes![OUTFIT_MASK_GLTF_ATTRIBUTE];
    expect(checkAvatarJson(json).join()).toContain("without the _OUTFIT_MASK attribute: outfit_2");
  });
});

describe("checkAvatarScene", () => {
  it("accepts the fixture", () => {
    const { scene, animations } = buildFixtureAvatar();
    expect(checkAvatarScene(scene, animations)).toEqual([]);
  });

  it("refuses a model without one style mesh or without the mask", () => {
    const missing = buildFixtureAvatar({ omitStyles: ["outfit_3"] });
    expect(checkAvatarScene(missing.scene, missing.animations)).toEqual([
      "missing outfit mesh: outfit_3",
    ]);
    const unmasked = buildFixtureAvatar({ omitMask: true });
    expect(checkAvatarScene(unmasked.scene, unmasked.animations).join()).toContain(
      "without the _OUTFIT_MASK attribute",
    );
  });
});
