import { WORLD_AREAS, type AreaId } from "@church/shared";
import type { ReactNode } from "react";
import { areaAssetName } from "./assetNames";
import { ModelSlot } from "./ModelSlot";

interface AreaModelProps {
  area: AreaId;
  /** The grey-box visuals of the area (floor and walls). Colliders are not part of it. */
  fallback: ReactNode;
}

/**
 * An area drawn from its model: origin at the area center, floor at y = 0 (the contract). The
 * grey-box shows while the model loads and stays if it is missing or broken. Colliders come from
 * `shared` and are built by the area, never by this component.
 */
export function AreaModel({ area, fallback }: AreaModelProps) {
  const rect = WORLD_AREAS[area];
  const position: [number, number, number] = [
    (rect.minX + rect.maxX) / 2,
    0,
    (rect.minZ + rect.maxZ) / 2,
  ];
  return (
    <ModelSlot name={areaAssetName(area)} fallback={fallback}>
      {({ scene }) => <primitive object={scene} position={position} />}
    </ModelSlot>
  );
}
