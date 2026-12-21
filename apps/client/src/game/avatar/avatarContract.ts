import { Mesh, SkinnedMesh, type AnimationClip, type Material, type Object3D } from "three";
import { PLAYER_HEIGHT } from "@church/shared";
import { CLIP_NAMES } from "./avatarClips";
import {
  OUTFIT_MASK_GLTF_ATTRIBUTE,
  OUTFIT_MASK_ATTRIBUTE,
  OUTFIT_MESH_NAMES,
} from "./outfitMaterial";

// The avatar model contract (Spec 31, art guide section 13). One checker for two places: the
// asset pipeline reads the glTF JSON (`checkAvatarJson`, used by the fit check), and the game
// checks the loaded model before it draws it (`checkAvatarScene`). A model that breaks the
// contract is refused loudly and the capsule shows.

/** The avatar class budget (art guide section 5). */
export const AVATAR_LIMITS = {
  maxTriangles: 5000,
  maxBones: 30,
  materials: 1,
  /** Atlas side in pixels. The pipeline checks the texture, this check cannot read it. */
  atlasSize: 512,
} as const;

/** The model's total height (feet at y = 0) and how far it may be off, in meters. */
export const AVATAR_HEIGHT = PLAYER_HEIGHT;
export const AVATAR_HEIGHT_TOLERANCE = 0.1;
export const AVATAR_FEET_TOLERANCE = 0.05;

/** The parts of glTF JSON this check reads. */
export interface AvatarGltfJson {
  nodes?: { name?: string; skin?: number; mesh?: number }[];
  skins?: { joints?: number[] }[];
  meshes?: {
    name?: string;
    primitives?: { indices?: number; attributes?: Record<string, number> }[];
  }[];
  accessors?: { count?: number }[];
  materials?: unknown[];
  animations?: { name?: string }[];
}

function missingClips(names: Iterable<string>): string[] {
  const have = new Set(names);
  return CLIP_NAMES.filter((name) => !have.has(name));
}

function clipProblem(missing: string[]): string[] {
  return missing.length === 0
    ? []
    : [`missing animation clip${missing.length > 1 ? "s" : ""}: ${missing.join(", ")}`];
}

/** Problems of an avatar glTF's JSON (no GPU, no decoding). Empty means it follows the contract. */
export function checkAvatarJson(json: AvatarGltfJson): string[] {
  const problems: string[] = [];
  const accessors = json.accessors ?? [];
  const meshes = json.meshes ?? [];
  const skinned = (json.nodes ?? []).filter(
    (node) => node.skin !== undefined && node.mesh !== undefined,
  );
  let bodyTriangles = 0;
  let largestStyle = 0;
  const found = new Set<string>();
  const withoutMask: string[] = [];
  for (const node of skinned) {
    const mesh = meshes[node.mesh ?? -1];
    const name = node.name ?? mesh?.name ?? "";
    const triangles = (mesh?.primitives ?? []).reduce((sum, primitive) => {
      const index =
        primitive.indices !== undefined ? primitive.indices : primitive.attributes?.POSITION;
      return sum + Math.floor((accessors[index ?? -1]?.count ?? 0) / 3);
    }, 0);
    if (OUTFIT_MESH_NAMES.includes(name)) {
      found.add(name);
      largestStyle = Math.max(largestStyle, triangles);
      const masked = (mesh?.primitives ?? []).every(
        (primitive) => primitive.attributes?.[OUTFIT_MASK_GLTF_ATTRIBUTE] !== undefined,
      );
      if (!masked) withoutMask.push(name);
    } else {
      bodyTriangles += triangles;
    }
  }
  const missingStyles = OUTFIT_MESH_NAMES.filter((name) => !found.has(name));
  if (missingStyles.length > 0) {
    problems.push(
      `missing outfit mesh${missingStyles.length > 1 ? "es" : ""}: ${missingStyles.join(", ")}`,
    );
  }
  if (withoutMask.length > 0) {
    problems.push(
      `outfit mesh without the ${OUTFIT_MASK_GLTF_ATTRIBUTE} attribute: ${withoutMask.join(", ")}`,
    );
  }
  const bones = json.skins?.[0]?.joints?.length ?? 0;
  if (bones > AVATAR_LIMITS.maxBones) {
    problems.push(`${bones} bones, at most ${AVATAR_LIMITS.maxBones}`);
  }
  // What one avatar draws: the body part plus one style (the largest, to be safe).
  const triangles = bodyTriangles + largestStyle;
  if (triangles > AVATAR_LIMITS.maxTriangles) {
    problems.push(`${triangles} triangles, at most ${AVATAR_LIMITS.maxTriangles}`);
  }
  const materials = json.materials?.length ?? 0;
  if (materials > AVATAR_LIMITS.materials) {
    problems.push(`${materials} materials, exactly ${AVATAR_LIMITS.materials} (one atlas)`);
  }
  problems.push(...clipProblem(missingClips((json.animations ?? []).map((a) => a.name ?? ""))));
  return problems;
}

/** Problems of a loaded avatar scene and its clips. Empty means the game may draw it rigged. */
export function checkAvatarScene(root: Object3D, animations: readonly AnimationClip[]): string[] {
  const problems: string[] = [];
  const skinned: SkinnedMesh[] = [];
  const materials = new Set<Material>();
  root.traverse((object) => {
    if (object instanceof SkinnedMesh) skinned.push(object);
    if (object instanceof Mesh) {
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
        materials.add(material);
      }
    }
  });
  const styles = OUTFIT_MESH_NAMES.map((name) => skinned.find((mesh) => mesh.name === name));
  const missingStyles = OUTFIT_MESH_NAMES.filter((_, i) => !styles[i]);
  if (missingStyles.length > 0) {
    problems.push(
      `missing outfit mesh${missingStyles.length > 1 ? "es" : ""}: ${missingStyles.join(", ")}`,
    );
  }
  const withoutMask = styles.filter(
    (mesh) => mesh && !mesh.geometry.getAttribute(OUTFIT_MASK_ATTRIBUTE),
  );
  if (withoutMask.length > 0) {
    problems.push(
      `outfit mesh without the ${OUTFIT_MASK_GLTF_ATTRIBUTE} attribute: ${withoutMask.map((m) => m!.name).join(", ")}`,
    );
  }
  const bones = skinned.reduce((most, mesh) => Math.max(most, mesh.skeleton.bones.length), 0);
  if (bones > AVATAR_LIMITS.maxBones) {
    problems.push(`${bones} bones, at most ${AVATAR_LIMITS.maxBones}`);
  }
  if (materials.size > AVATAR_LIMITS.materials) {
    problems.push(`${materials.size} materials, exactly ${AVATAR_LIMITS.materials} (one atlas)`);
  }
  problems.push(...clipProblem(missingClips(animations.map((clip) => clip.name))));
  return problems;
}
