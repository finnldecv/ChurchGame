import { Mesh, type BufferGeometry, type Material, type Object3D, type Texture } from "three";

import { moodRuntime } from "../scenes/moodRuntime";

// Baked lighting (Spec 30): interior static meshes carry a second UV set (`uv1`) and one lightmap
// texture per area. Avatars, candles and moving things stay dynamically lit and never get one.

export const LIGHTMAP_UV_CHANNEL = 1;
/** `material.userData` key holding the manifest intensity, before the lighting mood scales it. */
export const LIGHT_BASE_KEY = "lightMapBase";
const LIGHTMAP_UV_ATTRIBUTE = "uv1";

export interface LightmapResult {
  /** Meshes whose material now has the lightmap. */
  applied: number;
  /** Names of meshes skipped because they have no `uv1`. */
  skipped: string[];
}

type LightMapMaterial = Material & { lightMap?: Texture | null; lightMapIntensity?: number };

function materialsOf(mesh: Mesh): LightMapMaterial[] {
  return (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) as LightMapMaterial[];
}

function hasLightmapUv(geometry: BufferGeometry): boolean {
  return geometry.getAttribute(LIGHTMAP_UV_ATTRIBUTE) !== undefined;
}

/**
 * Puts `texture` on every mesh under `root` as `material.lightMap`, read from UV set 1, with the
 * manifest's intensity. A mesh without `uv1` is skipped and reported (the caller warns once). A
 * lit mesh stops receiving the sun's shadow so a baked shadow is not darkened twice. The texture
 * is shared, never cloned: its owner disposes it. Materials without `lightMap` support are left alone.
 */
export function applyLightmap(root: Object3D, texture: Texture, intensity: number): LightmapResult {
  texture.channel = LIGHTMAP_UV_CHANNEL;
  const result: LightmapResult = { applied: 0, skipped: [] };
  root.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    if (!hasLightmapUv(object.geometry)) {
      result.skipped.push(object.name || object.uuid);
      return;
    }
    let lit = false;
    for (const material of materialsOf(object)) {
      if (!("lightMap" in material)) continue;
      material.lightMap = texture;
      material.userData[LIGHT_BASE_KEY] = intensity;
      material.lightMapIntensity = intensity * moodRuntime.values.lightmapScale;
      material.needsUpdate = true;
      lit = true;
    }
    if (lit) {
      object.receiveShadow = false;
      result.applied++;
    }
  });
  return result;
}

/** Undoes `applyLightmap` on the materials it touched. It does not dispose the shared texture. */
export function removeLightmap(root: Object3D, texture: Texture): void {
  root.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    for (const material of materialsOf(object)) {
      if (material.lightMap === texture) {
        material.lightMap = null;
        delete material.userData[LIGHT_BASE_KEY];
        material.needsUpdate = true;
      }
    }
  });
}
