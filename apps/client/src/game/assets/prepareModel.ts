import { Mesh, type Object3D } from "three";
import { FLOOR_NODE } from "./fitCheck";

/** A mesh named like this is a collision shape from the artist, never drawn (code-standards). */
export const COLLIDER_SUFFIX = "_collider";

export interface PrepareOptions {
  /** Interior meshes with a baked lightmap do not receive the sun's shadow (set by `applyLightmap`). */
  receiveShadow?: boolean;
}

/**
 * Makes a loaded model ready to draw: meshes cast (except `floor`) and receive shadows, and `*_collider` meshes are
 * hidden. Colliders still come from `shared` (Spec 30 decision); a collider mesh is only kept
 * hidden here. Runs on the cached scene, so it only sets flags and creates nothing.
 */
export function prepareModel(root: Object3D, options: PrepareOptions = {}): Object3D {
  const receive = options.receiveShadow ?? true;
  root.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    if (object.name.endsWith(COLLIDER_SUFFIX)) {
      object.visible = false;
      return;
    }
    // A floor has nothing under it to shade, and casting would stripe it (shadow acne).
    object.castShadow = object.name !== FLOOR_NODE;
    object.receiveShadow = receive;
  });
  return root;
}
