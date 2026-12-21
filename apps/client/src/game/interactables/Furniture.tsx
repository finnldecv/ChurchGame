import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { useMemo } from "react";
import { PROP_TYPES, propAssetName } from "../assets/assetNames";
import { InstancedModel } from "../assets/InstancedModel";
import { ModelSlot } from "../assets/ModelSlot";
import { useAssetStore } from "../../stores/assetStore";
import { GreyInstances } from "./GreyInstances";
import {
  FURNITURE_COLLIDERS,
  FURNITURE_PARTS,
  partsOfProp,
  propPlacements,
} from "./furnitureParts";

/**
 * The shared furniture layout. A prop type that has a model in the manifest is drawn from it,
 * one instanced mesh per model mesh (Spec 30); the grey-box shows while it loads and stays if it
 * fails. Every other type is part of one instanced grey-box mesh (Spec 22): one draw call, plus one
 * in the shadow pass. Colliders always come from the shared footprints, never from a model. No lights.
 */
export function Furniture() {
  const manifest = useAssetStore((state) => state.manifest);
  const modelKey = PROP_TYPES.filter((type) => manifest?.assets[propAssetName(type)]).join(",");

  const modelTypes = useMemo(
    () => PROP_TYPES.filter((type) => modelKey.split(",").includes(type)),
    [modelKey],
  );
  const greyParts = useMemo(
    () =>
      modelTypes.length === 0
        ? FURNITURE_PARTS
        : FURNITURE_PARTS.filter((part) => !modelTypes.includes(part.prop)),
    [modelTypes],
  );

  return (
    <>
      <GreyInstances parts={greyParts} />
      {modelTypes.map((type) => (
        <ModelSlot
          key={type}
          name={propAssetName(type)}
          fallback={<GreyInstances parts={partsOfProp(type)} />}
        >
          {({ scene }) => <InstancedModel scene={scene} placements={propPlacements(type)} />}
        </ModelSlot>
      ))}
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
