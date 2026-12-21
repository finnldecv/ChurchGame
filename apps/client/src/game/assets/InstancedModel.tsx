import { useLayoutEffect, useMemo, useRef } from "react";
import type { Group, InstancedMesh } from "three";
import {
  collectModelParts,
  writePlacementMatrices,
  type ModelPart,
  type Placement,
} from "./instanceMatrices";

interface InstancedModelProps {
  scene: Group;
  placements: readonly Placement[];
}

/**
 * Draws a loaded model once per placement. Each mesh of the model becomes one instanced mesh that
 * shares the cached geometry and material (props share one atlas, so one material). The matrices
 * are written once; nothing runs per frame.
 */
export function InstancedModel({ scene, placements }: InstancedModelProps) {
  const parts = useMemo(() => collectModelParts(scene), [scene]);
  return (
    <>
      {parts.map((part, index) => (
        <InstancedPart key={`${part.name}#${index}`} part={part} placements={placements} />
      ))}
    </>
  );
}

function InstancedPart({
  part,
  placements,
}: {
  part: ModelPart;
  placements: readonly Placement[];
}) {
  const ref = useRef<InstancedMesh>(null);

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    writePlacementMatrices(mesh, placements, part.matrix);
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [part, placements]);

  return (
    <instancedMesh
      // A new count needs a new mesh: the instance buffer is fixed at creation.
      key={placements.length}
      ref={ref}
      args={[part.geometry, part.material, placements.length]}
      castShadow
      receiveShadow
      // The geometry and material belong to the cached model: never dispose them here.
      dispose={null}
    />
  );
}
