import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { WORLD_BOUNDS } from "@church/shared";
import { BOUNDARY_WALL_THICKNESS, GROUND_COLLIDER_THICKNESS, WALL_HEIGHT } from "./sceneConstants";

type Vec3 = [number, number, number];

const { minX, maxX, minZ, maxZ } = WORLD_BOUNDS;
const width = maxX - minX;
const depth = maxZ - minZ;
const centerX = (minX + maxX) / 2;
const centerZ = (minZ + maxZ) / 2;
const half = BOUNDARY_WALL_THICKNESS / 2;
const wallHalfHeight = WALL_HEIGHT / 2;

interface Box {
  key: string;
  position: Vec3;
  halfExtents: Vec3;
}

// Top of the floor is y = 0. Invisible walls sit just outside WORLD_BOUNDS.
const BOXES: Box[] = [
  {
    key: "floor",
    position: [centerX, -GROUND_COLLIDER_THICKNESS / 2, centerZ],
    halfExtents: [width / 2, GROUND_COLLIDER_THICKNESS / 2, depth / 2],
  },
  {
    key: "north",
    position: [centerX, wallHalfHeight, minZ - half],
    halfExtents: [width / 2 + BOUNDARY_WALL_THICKNESS, wallHalfHeight, half],
  },
  {
    key: "south",
    position: [centerX, wallHalfHeight, maxZ + half],
    halfExtents: [width / 2 + BOUNDARY_WALL_THICKNESS, wallHalfHeight, half],
  },
  {
    key: "west",
    position: [minX - half, wallHalfHeight, centerZ],
    halfExtents: [half, wallHalfHeight, depth / 2],
  },
  {
    key: "east",
    position: [maxX + half, wallHalfHeight, centerZ],
    halfExtents: [half, wallHalfHeight, depth / 2],
  },
];

export function GroundCollider() {
  return (
    <RigidBody type="fixed" colliders={false}>
      {BOXES.map((box) => (
        <CuboidCollider key={box.key} position={box.position} args={box.halfExtents} />
      ))}
    </RigidBody>
  );
}
