import { useLayoutEffect, useRef } from "react";
import {
  Color,
  Euler,
  Matrix4,
  Quaternion,
  Vector3,
  type BufferGeometry,
  type InstancedMesh,
} from "three";
import { BOX_GEOMETRY, greyboxMaterial } from "../scenes/greyboxShared";
import { FURNITURE_COLORS } from "../scenes/palette";

export interface GreyInstance {
  key: string;
  position: readonly [number, number, number];
  rotY: number;
  size: readonly [number, number, number];
  color: string;
}

// White, so each instance's own color is shown unchanged.
const material = greyboxMaterial(FURNITURE_COLORS.instanceBase);

interface GreyInstancesProps {
  parts: readonly GreyInstance[];
  geometry?: BufferGeometry;
}

/**
 * Grey-box shapes as one instanced mesh with a color per instance: one draw call, plus one in the
 * shadow pass. The matrices are written once, so nothing runs per frame. No lights.
 */
export function GreyInstances({ parts, geometry = BOX_GEOMETRY }: GreyInstancesProps) {
  const meshRef = useRef<InstancedMesh>(null);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const matrix = new Matrix4();
    const position = new Vector3();
    const rotation = new Quaternion();
    const euler = new Euler();
    const scale = new Vector3();
    const color = new Color();
    parts.forEach((part, index) => {
      position.set(...part.position);
      rotation.setFromEuler(euler.set(0, part.rotY, 0));
      scale.set(...part.size);
      mesh.setMatrixAt(index, matrix.compose(position, rotation, scale));
      mesh.setColorAt(index, color.set(part.color));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [parts]);

  if (parts.length === 0) return null;
  return (
    <instancedMesh
      // A new count needs a new mesh: the instance buffer is fixed at creation.
      key={parts.length}
      ref={meshRef}
      args={[geometry, material, parts.length]}
      castShadow
      receiveShadow
      dispose={null}
    />
  );
}
