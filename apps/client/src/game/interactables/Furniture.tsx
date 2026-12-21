import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { useLayoutEffect, useRef } from "react";
import { Color, Euler, Matrix4, Quaternion, Vector3, type InstancedMesh } from "three";
import { BOX_GEOMETRY, greyboxMaterial } from "../scenes/greyboxShared";
import { FURNITURE_COLORS } from "../scenes/palette";
import { FURNITURE_COLLIDERS, FURNITURE_PARTS } from "./furnitureParts";

// White, so each instance's own color is shown unchanged.
const material = greyboxMaterial(FURNITURE_COLORS.instanceBase);

/**
 * The shared furniture layout as grey boxes. Every part (pews, benches, the candle stand and its
 * holders, the boards) is one instance of one unit box with its own color: one draw call, plus
 * one in the shadow pass. The matrices are written once, so nothing runs per frame. No lights.
 */
export function Furniture() {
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
    FURNITURE_PARTS.forEach((part, index) => {
      position.set(...part.position);
      rotation.setFromEuler(euler.set(0, part.rotY, 0));
      scale.set(...part.size);
      mesh.setMatrixAt(index, matrix.compose(position, rotation, scale));
      mesh.setColorAt(index, color.set(part.color));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, []);

  return (
    <>
      <instancedMesh
        ref={meshRef}
        args={[BOX_GEOMETRY, material, FURNITURE_PARTS.length]}
        castShadow
        receiveShadow
      />
      <RigidBody type="fixed" colliders={false}>
        {FURNITURE_COLLIDERS.map((collider) => (
          <CuboidCollider
            key={collider.key}
            position={[...collider.position]}
            rotation={[0, collider.rotY, 0]}
            args={[...collider.halfExtents]}
          />
        ))}
      </RigidBody>
    </>
  );
}
