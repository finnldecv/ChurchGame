import { Mesh, SkinnedMesh, type AnimationClip, type Material, type Object3D } from "three";
import { PLAYER_HEIGHT } from "@church/shared";
import { CLIP_NAMES } from "./avatarClips";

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
  nodes?: { skin?: number; mesh?: number }[];
  skins?: { joints?: number[] }[];
  meshes?: { primitives?: { indices?: number; attributes?: Record<string, number> }[] }[];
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
  const skinned = (json.nodes ?? []).filter(
    (node) => node.skin !== undefined && node.mesh !== undefined,
  );
  if (skinned.length !== 1) {
    problems.push(`needs exactly one skinned mesh, found ${skinned.length}`);
  }
  const bones = json.skins?.[0]?.joints?.length ?? 0;
  if (bones > AVATAR_LIMITS.maxBones) {
    problems.push(`${bones} bones, at most ${AVATAR_LIMITS.maxBones}`);
  }
  const accessors = json.accessors ?? [];
  let triangles = 0;
  for (const mesh of json.meshes ?? []) {
    for (const primitive of mesh.primitives ?? []) {
      const index =
        primitive.indices !== undefined ? primitive.indices : primitive.attributes?.POSITION;
      triangles += Math.floor((accessors[index ?? -1]?.count ?? 0) / 3);
    }
  }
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
  if (skinned.length !== 1) {
    problems.push(`needs exactly one skinned mesh, found ${skinned.length}`);
  }
  const bones = skinned[0]?.skeleton.bones.length ?? 0;
  if (bones > AVATAR_LIMITS.maxBones) {
    problems.push(`${bones} bones, at most ${AVATAR_LIMITS.maxBones}`);
  }
  if (materials.size > AVATAR_LIMITS.materials) {
    problems.push(`${materials.size} materials, exactly ${AVATAR_LIMITS.materials} (one atlas)`);
  }
  problems.push(...clipProblem(missingClips(animations.map((clip) => clip.name))));
  return problems;
}
