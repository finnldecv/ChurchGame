import { BoxGeometry, MeshStandardMaterial } from "three";

// One unit box and one material per color, shared by every grey-box wall and
// floor. Meshes scale the box to size. These live for the whole session.
export const BOX_GEOMETRY = new BoxGeometry(1, 1, 1);

const materials = new Map<string, MeshStandardMaterial>();

export function greyboxMaterial(color: string): MeshStandardMaterial {
  let material = materials.get(color);
  if (!material) {
    material = new MeshStandardMaterial({ color });
    materials.set(color, material);
  }
  return material;
}
