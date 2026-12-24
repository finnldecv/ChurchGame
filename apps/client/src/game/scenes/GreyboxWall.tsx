import { useMemo } from "react";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { BOX_GEOMETRY, greyboxMaterial } from "./greyboxShared";
import { WALL_HEIGHT } from "./sceneConstants";
import { wallBoxes } from "./wallBoxes";
import type { WallLine } from "./wallSegments";

/** Which half of a wall to build: the solid collider, the grey-box mesh, or both. */
export type WallPart = "both" | "collider" | "visual";

interface GreyboxWallProps {
  line: WallLine;
  color: string;
  height?: number;
  part?: WallPart;
}

/**
 * A wall line from the shared layout. The collider is always built from the shared data. When an
 * area is drawn from its model (Spec 30), only the collider stays and the mesh is the fallback.
 */
export function GreyboxWall({
  line,
  color,
  height = WALL_HEIGHT,
  part = "both",
}: GreyboxWallProps) {
  const boxes = useMemo(() => wallBoxes(line, height), [line, height]);
  const material = greyboxMaterial(color);

  return (
    <>
      {boxes.map((box) => {
        const mesh = (
          <mesh
            geometry={BOX_GEOMETRY}
            material={material}
            scale={box.size}
            castShadow
            receiveShadow
          />
        );
        if (part === "visual") {
          return (
            <group key={box.key} position={box.position}>
              {mesh}
            </group>
          );
        }
        return (
          <RigidBody key={box.key} type="fixed" position={box.position} colliders={false}>
            <CuboidCollider args={[box.size[0] / 2, box.size[1] / 2, box.size[2] / 2]} />
            {part === "both" && mesh}
          </RigidBody>
        );
      })}
    </>
  );
}
