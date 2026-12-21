import { describe, expect, it } from "vitest";
import type { BufferAttribute } from "three";
import { Color, Mesh, MeshStandardMaterial, ShaderLib } from "three";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { DEFAULT_AVATAR, OUTFIT_COLORS, OUTFIT_STYLES } from "@church/shared";
import { buildFixtureAvatar } from "./avatarFixture";
import {
  OUTFIT_MASK_ATTRIBUTE,
  OUTFIT_MESH_NAMES,
  OutfitLook,
  createOutfitMaterial,
  createOutfitUniform,
  ensureOutfitMask,
  mixOutfit,
  outfitMeshName,
  patchOutfitShader,
} from "./outfitMaterial";
import { RigController } from "./rigController";

function meshNamed(root: { traverse: (f: (o: unknown) => void) => void }, name: string): Mesh {
  let found: Mesh | undefined;
  root.traverse((o) => {
    if (o instanceof Mesh && o.name === name) found = o;
  });
  return found!;
}

describe("mixOutfit", () => {
  it("keeps the base where the mask is 0 and tints where it is 1", () => {
    expect(mixOutfit(0.8, 0.5, 0)).toBeCloseTo(0.8);
    expect(mixOutfit(0.8, 0.5, 1)).toBeCloseTo(0.4);
    expect(mixOutfit(0.8, 0.5, 0.5)).toBeCloseTo(0.6);
  });

  it("shows a white (neutral light) base in exactly the outfit color", () => {
    expect(mixOutfit(1, 0.25, 1)).toBeCloseTo(0.25);
  });
});

describe("outfit mesh names", () => {
  it("maps a style id to its mesh name, one per style", () => {
    expect(outfitMeshName("outfit-2")).toBe("outfit_2");
    expect(OUTFIT_MESH_NAMES).toEqual(["outfit_1", "outfit_2", "outfit_3"]);
    expect(OUTFIT_MESH_NAMES).toHaveLength(OUTFIT_STYLES.length);
  });
});

describe("patchOutfitShader", () => {
  it("patches three's standard shader and shares the uniform object", () => {
    const uniform = createOutfitUniform();
    const shader = {
      vertexShader: ShaderLib.standard.vertexShader,
      fragmentShader: ShaderLib.standard.fragmentShader,
      uniforms: {} as Record<string, unknown>,
    };
    patchOutfitShader(shader, uniform);
    expect(shader.vertexShader).toContain(`attribute float ${OUTFIT_MASK_ATTRIBUTE};`);
    expect(shader.vertexShader).toContain("vOutfitMask = ");
    expect(shader.fragmentShader).toContain("uniform vec3 outfitColor;");
    expect(shader.fragmentShader).toContain("mix(diffuseColor.rgb");
    expect(shader.uniforms.outfitColor).toBe(uniform);
  });

  it("throws if a chunk it patches is missing", () => {
    expect(() =>
      patchOutfitShader(
        { vertexShader: "", fragmentShader: "", uniforms: {} },
        createOutfitUniform(),
      ),
    ).toThrow(/not found/);
  });
});

describe("createOutfitMaterial", () => {
  it("clones the material (textures stay shared) and gives all clones one program key", () => {
    const source = new MeshStandardMaterial({ name: "atlas" });
    const a = createOutfitMaterial(source, createOutfitUniform());
    const b = createOutfitMaterial(source, createOutfitUniform());
    expect(a).not.toBe(source);
    expect(a.name).toBe("atlas");
    expect(a.customProgramCacheKey()).toBe(b.customProgramCacheKey());
    expect(a.onBeforeCompile.toString()).toBe(b.onBeforeCompile.toString());
  });
});

describe("ensureOutfitMask", () => {
  it("adds a zero mask where there is none and keeps an existing one", () => {
    const { scene } = buildFixtureAvatar({ omitMask: true });
    ensureOutfitMask(scene);
    const outfit = meshNamed(scene, "outfit_1");
    const mask = outfit.geometry.getAttribute(OUTFIT_MASK_ATTRIBUTE) as BufferAttribute;
    expect(mask.count).toBe(3);
    expect(Array.from(mask.array)).toEqual([0, 0, 0]);
    const body = meshNamed(scene, "avatar-body");
    const bodyMask = body.geometry.getAttribute(OUTFIT_MASK_ATTRIBUTE);
    ensureOutfitMask(scene);
    expect(body.geometry.getAttribute(OUTFIT_MASK_ATTRIBUTE)).toBe(bodyMask);
  });
});

describe("OutfitLook", () => {
  it("starts on the default style and color, creating its uniform once", () => {
    const { scene } = buildFixtureAvatar();
    const look = new OutfitLook(scene);
    expect(look.style).toBe(DEFAULT_AVATAR.outfitStyle);
    expect(look.color).toBe(DEFAULT_AVATAR.outfitColor);
    const uniform = look.uniform;
    look.set("outfit-2", "plum");
    expect(look.uniform).toBe(uniform);
  });

  it("shows only the chosen style mesh and always the body", () => {
    const { scene } = buildFixtureAvatar();
    const look = new OutfitLook(scene);
    for (const style of OUTFIT_STYLES) {
      look.set(style.id, "gold");
      for (const name of OUTFIT_MESH_NAMES) {
        expect(meshNamed(scene, name).visible).toBe(name === outfitMeshName(style.id));
      }
      expect(meshNamed(scene, "avatar-body").visible).toBe(true);
    }
  });

  it("sets the uniform to each outfit color's hex", () => {
    const { scene } = buildFixtureAvatar();
    const look = new OutfitLook(scene);
    for (const color of OUTFIT_COLORS) {
      look.set("outfit-1", color.id);
      expect(look.uniform.value.getHex()).toBe(new Color(color.hex).getHex());
    }
  });

  it("reads unknown ids as the default", () => {
    const { scene } = buildFixtureAvatar();
    const look = new OutfitLook(scene);
    look.set("outfit-3", "plum");
    look.set("robe", "neon");
    expect(look.style).toBe(DEFAULT_AVATAR.outfitStyle);
    expect(look.color).toBe(DEFAULT_AVATAR.outfitColor);
    look.set(undefined, undefined);
    expect(look.style).toBe(DEFAULT_AVATAR.outfitStyle);
  });

  it("gives each avatar its own material and color, with the source untouched", () => {
    const { scene } = buildFixtureAvatar();
    const sourceMaterial = meshNamed(scene, "outfit_1").material;
    const one = new OutfitLook(cloneSkinned(scene));
    const two = new OutfitLook(cloneSkinned(scene));
    one.set("outfit-1", "plum");
    two.set("outfit-1", "sky");
    expect(one.uniform.value.getHex()).not.toBe(two.uniform.value.getHex());
    expect(meshNamed(scene, "outfit_1").material).toBe(sourceMaterial);
  });

  it("uses one material for all the meshes of one avatar", () => {
    const { scene, animations } = buildFixtureAvatar();
    const rig = new RigController(scene, animations);
    const materials = new Set<unknown>();
    rig.root.traverse((o) => {
      if (o instanceof Mesh) materials.add(o.material);
    });
    expect(materials.size).toBe(1);
    expect([...materials][0]).not.toBe(meshNamed(scene, "outfit_1").material);
    rig.dispose();
  });
});

describe("RigController look", () => {
  it("each rig clone has its own look, so two rigs can differ", () => {
    const { scene, animations } = buildFixtureAvatar();
    const a = new RigController(scene, animations);
    const b = new RigController(scene, animations);
    a.look.set("outfit-2", "plum");
    b.look.set("outfit-3", "sky");
    expect(a.look.style).toBe("outfit-2");
    expect(b.look.style).toBe("outfit-3");
    expect(meshNamed(a.root, "outfit_2").visible).toBe(true);
    expect(meshNamed(b.root, "outfit_2").visible).toBe(false);
    a.dispose();
    b.dispose();
  });
});
