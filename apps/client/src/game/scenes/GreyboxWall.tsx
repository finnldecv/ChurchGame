import { useMemo } from "react";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { BOX_GEOMETRY, greyboxMaterial } from "./greyboxShared";
import { DOOR_WIDTH, WALL_HEIGHT, WALL_THICKNESS } from "./sceneConstants";
import { buildWallSegments, type WallLine } from "./wallSegments";

type Vec3 = [number, number, number];

interface WallBox {
  key: string;
  position: Vec3;
  size: Vec3;
  halfExtents: Vec3;
}

function buildBoxes(line: WallLine, height: number): WallBox[] {
  return buildWallSegments(line, DOOR_WIDTH).map((segment) => {
    // Walls running along x also cover the corner square at their open ends,
    // so perpendicular walls meet without a notch. The collider matches.
    const extend = line.along === "x" ? WALL_THICKNESS / 2 : 0;
    const from = segment.from === line.from ? segment.from - extend : segment.from;
    const to = segment.to === line.to ? segment.to + extend : segment.to;
    const length = to - from;
    const center = (from + to) / 2;
    const size: Vec3 =
      line.along === "x" ? [length, height, WALL_THICKNESS] : [WALL_THICKNESS, height, length];
    const position: Vec3 =
      line.along === "x" ? [center, height / 2, line.fixed] : [line.fixed, height / 2, center];
    return {
      key: `${line.along}-${line.fixed}-${segment.from}`,
      position,
      size,
      halfExtents: [size[0] / 2, size[1] / 2, size[2] / 2],
    };
  });
}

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
  const boxes = useMemo(() => buildBoxes(line, height), [line, height]);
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
            <CuboidCollider args={box.halfExtents} />
            {part === "both" && mesh}
          </RigidBody>
        );
      })}
    </>
  );
}
