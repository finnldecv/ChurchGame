import { useMemo } from "react";
import { WORLD_AREAS, type AreaId } from "@church/shared";
import { BOX_GEOMETRY, greyboxMaterial } from "./greyboxShared";
import { AREA_TINTS } from "./palette";
import { FLOOR_THICKNESS } from "./sceneConstants";

interface AreaFloorProps {
  area: AreaId;
}

// Visual only: the ground collider provides the walkable surface.
export function AreaFloor({ area }: AreaFloorProps) {
  const { position, size } = useMemo(() => {
    const rect = WORLD_AREAS[area];
    return {
      position: [(rect.minX + rect.maxX) / 2, FLOOR_THICKNESS / 2, (rect.minZ + rect.maxZ) / 2] as [
        number,
        number,
        number,
      ],
      size: [rect.maxX - rect.minX, FLOOR_THICKNESS, rect.maxZ - rect.minZ] as [
        number,
        number,
        number,
      ],
    };
  }, [area]);

  return (
    <mesh
      geometry={BOX_GEOMETRY}
      material={greyboxMaterial(AREA_TINTS[area])}
      position={position}
      scale={size}
      receiveShadow
    />
  );
}
