import {
  Euler,
  Matrix4,
  Quaternion,
  Vector3,
  type BufferGeometry,
  type Material,
  type Mesh,
  type Object3D,
} from "three";

/** A model copy's place on the floor: x, z and the turn about the Y axis, as in `furniture.ts`. */
export interface Placement {
  x: number;
  z: number;
  rotY: number;
  /** Height of the model's floor. Default 0. */
  y?: number;
}

/** A drawable part of a model: its geometry and material and where it sits inside the model. */
export interface ModelPart {
  geometry: BufferGeometry;
  material: Material | Material[];
  /** The part's matrix relative to the model root. */
  matrix: Matrix4;
  name: string;
}

/** The visible meshes of a model with their matrices relative to the root. Does not clone anything. */
export function collectModelParts(root: Object3D): ModelPart[] {
  root.updateMatrixWorld(true);
  const inverseRoot = new Matrix4().copy(root.matrixWorld).invert();
  const parts: ModelPart[] = [];
  root.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh || !mesh.visible) return;
    parts.push({
      geometry: mesh.geometry,
      material: mesh.material,
      matrix: new Matrix4().multiplyMatrices(inverseRoot, mesh.matrixWorld),
      name: mesh.name,
    });
  });
  return parts;
}

const position = new Vector3();
const rotation = new Quaternion();
const euler = new Euler();
const scale = new Vector3(1, 1, 1);
const placed = new Matrix4();
const combined = new Matrix4();

/** Writes `placement x partMatrix` for each placement into any target with `setMatrixAt`. */
export function writePlacementMatrices(
  target: { setMatrixAt: (index: number, matrix: Matrix4) => void },
  placements: readonly Placement[],
  partMatrix: Matrix4,
): void {
  placements.forEach((placement, index) => {
    position.set(placement.x, placement.y ?? 0, placement.z);
    rotation.setFromEuler(euler.set(0, placement.rotY, 0));
    placed.compose(position, rotation, scale);
    target.setMatrixAt(index, combined.multiplyMatrices(placed, partMatrix));
  });
}
