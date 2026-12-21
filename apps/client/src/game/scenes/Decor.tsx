import { DECOR_KINDS, type DecorKind } from "@church/shared";
import { CuboidCollider, CylinderCollider, RigidBody } from "@react-three/rapier";
import { useMemo } from "react";
import { CylinderGeometry } from "three";
import { decorAssetName } from "../assets/assetNames";
import { InstancedModel } from "../assets/InstancedModel";
import { ModelSlot } from "../assets/ModelSlot";
import { useAssetStore } from "../../stores/assetStore";
import { GreyInstances } from "../interactables/GreyInstances";
import { DECOR_COLLIDERS, decorOfKind, greyDecorOfKind, greyDecorParts } from "./decorParts";

// A unit cylinder (radius 0.5, height 1), scaled per instance. Lives for the whole session.
const CYLINDER_GEOMETRY = new CylinderGeometry(0.5, 0.5, 1, 16);

/**
 * Fountain, trees, lanterns, planters, flower beds and the altar table (Spec 30). A kind with a
 * model in the manifest is drawn from it; the rest are grey-box stand-ins (two instanced meshes).
 * Colliders come from `shared/decor.ts` either way, so the grey-box and the model block the same places.
 */
export function Decor() {
  const manifest = useAssetStore((state) => state.manifest);
  const modelKey = DECOR_KINDS.filter((kind) => manifest?.assets[decorAssetName(kind)]).join(",");
  const modelKinds = useMemo(
    () => DECOR_KINDS.filter((kind) => modelKey.split(",").includes(kind)),
    [modelKey],
  );
  const grey = useMemo(() => greyDecorParts(modelKinds), [modelKinds]);

  return (
    <>
      <GreyInstances parts={grey.boxes} />
      <GreyInstances parts={grey.cylinders} geometry={CYLINDER_GEOMETRY} />
      {modelKinds.map((kind) => (
        <DecorModel key={kind} kind={kind} />
      ))}
      <RigidBody type="fixed" colliders={false}>
        {DECOR_COLLIDERS.map((collider) =>
          collider.shape === "cylinder" ? (
            <CylinderCollider
              key={collider.key}
              position={[...collider.position]}
              args={[collider.halfExtents[0], collider.halfExtents[1]]}
            />
          ) : (
            <CuboidCollider
              key={collider.key}
              position={[...collider.position]}
              rotation={[0, collider.rotY, 0]}
              args={[...collider.halfExtents]}
            />
          ),
        )}
      </RigidBody>
    </>
  );
}

function DecorModel({ kind }: { kind: DecorKind }) {
  const fallback = useMemo(() => greyDecorOfKind(kind), [kind]);
  return (
    <ModelSlot
      name={decorAssetName(kind)}
      fallback={
        <>
          <GreyInstances parts={fallback.boxes} />
          <GreyInstances parts={fallback.cylinders} geometry={CYLINDER_GEOMETRY} />
        </>
      }
    >
      {({ scene }) => <InstancedModel scene={scene} placements={decorOfKind(kind)} />}
    </ModelSlot>
  );
}
