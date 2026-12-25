import { useFrame } from "@react-three/fiber";
import { ConvexHullCollider, RigidBody } from "@react-three/rapier";
import { useRef } from "react";
import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  MeshStandardMaterial,
  type Group,
} from "three";
import { localPosition } from "../player/localPosition";
import { ROOF_COLORS } from "./palette";
import { ROOF_GABLES, ROOF_HULLS, ROOF_SLOPES, isUnderRoof, triangulate } from "./roofLayout";

type Collider = NonNullable<React.ComponentRef<typeof ConvexHullCollider>>;

// Built once and kept for the whole session.
function roofMesh(polygons: typeof ROOF_SLOPES, color: string) {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(triangulate(polygons), 3));
  geometry.computeVertexNormals();
  // Double-sided: the overhangs are seen from below.
  return { geometry, material: new MeshStandardMaterial({ color, side: DoubleSide }) };
}

const SLOPES = roofMesh(ROOF_SLOPES, ROOF_COLORS.slope);
const GABLES = roofMesh(ROOF_GABLES, ROOF_COLORS.gable);
// Stable references: new args would make the colliders again, enabled.
const HULL_ARGS = ROOF_HULLS.map((hull): [Float32Array] => [hull]);

/**
 * The pitched roofs (Spec 47). Hidden while the local player is in the nave or the chapel; while
 * shown, a hull under each roof stops the camera ray. Each client decides for itself.
 */
export function ChurchRoof() {
  const group = useRef<Group>(null);
  const colliders = useRef<(Collider | null)[]>([]);
  const shown = useRef<boolean | null>(null);

  useFrame(() => {
    const show = !isUnderRoof(localPosition.x, localPosition.z);
    if (show === shown.current || !group.current) return;
    // The colliders appear a commit after the mesh: try again next frame until both are there.
    for (let i = 0; i < HULL_ARGS.length; i++) if (!colliders.current[i]) return;
    group.current.visible = show;
    for (let i = 0; i < HULL_ARGS.length; i++) colliders.current[i]!.setEnabled(show);
    shown.current = show;
  });

  return (
    <>
      <group ref={group}>
        <mesh geometry={SLOPES.geometry} material={SLOPES.material} castShadow receiveShadow />
        <mesh geometry={GABLES.geometry} material={GABLES.material} castShadow receiveShadow />
      </group>
      <RigidBody type="fixed" colliders={false}>
        {HULL_ARGS.map((args, i) => (
          <ConvexHullCollider
            key={i}
            args={args}
            ref={(collider) => {
              colliders.current[i] = collider;
            }}
          />
        ))}
      </RigidBody>
    </>
  );
}
