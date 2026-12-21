import { describe, expect, it } from "vitest";
import { CLIP_NAMES } from "./avatarClips";
import { AVATAR_LIMITS, checkAvatarJson, type AvatarGltfJson } from "./avatarContract";

function goodJson(): AvatarGltfJson {
  return {
    nodes: [{ skin: 0, mesh: 0 }],
    skins: [{ joints: Array.from({ length: 24 }, (_, i) => i) }],
    meshes: [{ primitives: [{ indices: 1, attributes: { POSITION: 0 } }] }],
    accessors: [{ count: 3000 }, { count: 9000 }],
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
    json.accessors = [{ count: 3000 }, { count: (AVATAR_LIMITS.maxTriangles + 1) * 3 }];
    json.materials = [{}, {}];
    const problems = checkAvatarJson(json).join("|");
    expect(problems).toContain("31 bones");
    expect(problems).toContain("5001 triangles");
    expect(problems).toContain("2 materials");
  });

  it("needs exactly one skinned mesh", () => {
    const json = goodJson();
    json.nodes = [{ mesh: 0 }];
    expect(checkAvatarJson(json).join()).toContain("exactly one skinned mesh, found 0");
    json.nodes = [
      { skin: 0, mesh: 0 },
      { skin: 0, mesh: 0 },
    ];
    expect(checkAvatarJson(json).join()).toContain("found 2");
  });
});
