import { BufferAttribute, Color, Mesh, type Material, type Object3D } from "three";
import { OUTFIT_STYLES, outfitColorFor, outfitStyleFor } from "@church/shared";

// The outfit color swap and style variants of the rigged avatar (Spec 32).
//
// The avatar file keeps ONE material. Parts that are outfit carry a per-vertex mask of 1 in the
// custom glTF attribute `_OUTFIT_MASK` (skin and hair carry 0), and a small shader patch tints the
// base color there: `mix(base, base * outfitColor, mask)`. Each drawn avatar gets a clone of the
// material with its own color uniform; every clone has the same shader source, so they share one
// compiled program. The outfit parts are painted in a light neutral, so the colors read true.

/** The attribute name in the glTF file. */
export const OUTFIT_MASK_GLTF_ATTRIBUTE = "_OUTFIT_MASK";
/** The name `GLTFLoader` gives it in the geometry (lowercased). */
export const OUTFIT_MASK_ATTRIBUTE = "_outfit_mask";

/** The mesh that holds an outfit style: `outfit-2` is drawn from the mesh `outfit_2`. */
export function outfitMeshName(styleId: string): string {
  return styleId.replace(/-/g, "_");
}

/** The mesh names of every style the model must carry. */
export const OUTFIT_MESH_NAMES: readonly string[] = OUTFIT_STYLES.map((style) =>
  outfitMeshName(style.id),
);

/** What the shader computes for one color channel, for tests and for reasoning about colors. */
export function mixOutfit(base: number, tint: number, mask: number): number {
  return base + (base * tint - base) * mask;
}

export interface OutfitUniform {
  value: Color;
}

/** One uniform per avatar. Made once; the color is changed in place. */
export function createOutfitUniform(): OutfitUniform {
  return { value: new Color(1, 1, 1) };
}

interface ShaderLike {
  vertexShader: string;
  fragmentShader: string;
  uniforms: Record<string, unknown>;
}

const VERTEX_DECLARE = `#include <common>
attribute float ${OUTFIT_MASK_ATTRIBUTE};
varying float vOutfitMask;`;
const VERTEX_WRITE = `#include <begin_vertex>
vOutfitMask = ${OUTFIT_MASK_ATTRIBUTE};`;
const FRAGMENT_DECLARE = `#include <common>
uniform vec3 outfitColor;
varying float vOutfitMask;`;
const FRAGMENT_MIX = `#include <color_fragment>
diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * outfitColor, vOutfitMask);`;

/** Patches a standard material's shader source. Throws if three's chunks changed under it. */
export function patchOutfitShader(shader: ShaderLike, uniform: OutfitUniform): void {
  const steps: [keyof Pick<ShaderLike, "vertexShader" | "fragmentShader">, string, string][] = [
    ["vertexShader", "#include <common>", VERTEX_DECLARE],
    ["vertexShader", "#include <begin_vertex>", VERTEX_WRITE],
    ["fragmentShader", "#include <common>", FRAGMENT_DECLARE],
    ["fragmentShader", "#include <color_fragment>", FRAGMENT_MIX],
  ];
  for (const [stage, chunk, replacement] of steps) {
    if (!shader[stage].includes(chunk)) throw new Error(`outfit shader: ${chunk} not found`);
    shader[stage] = shader[stage].replace(chunk, replacement);
  }
  shader.uniforms.outfitColor = uniform;
}

/** A clone of the avatar material that tints by `uniform`. Textures stay shared with the source. */
export function createOutfitMaterial(source: Material, uniform: OutfitUniform): Material {
  const material = source.clone();
  material.onBeforeCompile = (shader) => patchOutfitShader(shader, uniform);
  // The same key for every clone, so they share one program.
  material.customProgramCacheKey = () => "outfit-mask-v1";
  return material;
}

/**
 * Gives every mesh geometry that lacks the mask a zero mask (no outfit part), once. Geometry is
 * shared by all clones, so this is idempotent. The shader declares the attribute for all meshes.
 */
export function ensureOutfitMask(root: Object3D): void {
  root.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    const geometry = object.geometry;
    if (geometry.getAttribute(OUTFIT_MASK_ATTRIBUTE)) return;
    const count = geometry.getAttribute("position")?.count ?? 0;
    geometry.setAttribute(OUTFIT_MASK_ATTRIBUTE, new BufferAttribute(new Float32Array(count), 1));
  });
}

/**
 * The look of one rigged avatar: its own material clone and uniform, and which style mesh shows.
 * Made once per rig clone. `set` changes nothing (and allocates nothing) when the ids are the
 * same as last time.
 */
export class OutfitLook {
  readonly uniform = createOutfitUniform();
  private readonly styleMeshes = new Map<string, Object3D>();
  private readonly materials: Material[] = [];
  private rawStyle: unknown = undefined;
  private rawColor: unknown = undefined;
  private styleId = "";
  private colorId = "";

  constructor(root: Object3D) {
    ensureOutfitMask(root);
    const clones = new Map<Material, Material>();
    root.traverse((object) => {
      if (OUTFIT_MESH_NAMES.includes(object.name)) this.styleMeshes.set(object.name, object);
      if (!(object instanceof Mesh)) return;
      const swap = (source: Material) => {
        let clone = clones.get(source);
        if (!clone) {
          clone = createOutfitMaterial(source, this.uniform);
          clones.set(source, clone);
          this.materials.push(clone);
        }
        return clone;
      };
      object.material = Array.isArray(object.material)
        ? object.material.map(swap)
        : swap(object.material);
    });
    this.set(undefined, undefined);
  }

  /** The style id shown now (a known id, the default for anything else). */
  get style(): string {
    return this.styleId;
  }

  get color(): string {
    return this.colorId;
  }

  set(style: unknown, color: unknown): void {
    if (style !== this.rawStyle || this.styleId === "") {
      this.rawStyle = style;
      const id = outfitStyleFor(style).id;
      if (id !== this.styleId) {
        this.styleId = id;
        const shown = outfitMeshName(id);
        this.styleMeshes.forEach((mesh, name) => {
          mesh.visible = name === shown;
        });
      }
    }
    if (color !== this.rawColor || this.colorId === "") {
      this.rawColor = color;
      const resolved = outfitColorFor(color);
      if (resolved.id !== this.colorId) {
        this.colorId = resolved.id;
        this.uniform.value.set(resolved.hex);
      }
    }
  }

  /** Frees the material clones. Textures and geometry belong to the cached model. */
  dispose(): void {
    for (const material of this.materials) material.dispose();
    this.materials.length = 0;
  }
}
