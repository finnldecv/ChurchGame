import type { ThreeEvent } from "@react-three/fiber";
import { useRapier } from "@react-three/rapier";
import { useRef } from "react";
import { WORLD_BOUNDS } from "@church/shared";
import { DRAG_THRESHOLD_PX } from "../../settings/cameraSettings";
import { useMoveTargetStore } from "../../stores/moveTargetStore";
import { GROUND_SIZE } from "../scenes/sceneConstants";

// A solid collider closer than the ground point than this means something
// (a wall) is in the way, so the click did not land on the ground.
const OCCLUSION_TOLERANCE = 0.1;

/**
 * Invisible catch-plane at y = 0 that turns a short click on the ground into
 * a move target. This is the pattern for pointer-driven interactables:
 * record the press, treat the release as a click only if the pointer barely
 * moved, then validate the hit before acting.
 */
export function GroundClickTarget() {
  const { world, rapier } = useRapier();
  const press = useRef({ x: 0, y: 0 });

  const onPointerDown = (event: ThreeEvent<PointerEvent>) => {
    if (event.button !== 0) return;
    press.current.x = event.clientX;
    press.current.y = event.clientY;
  };

  const onPointerUp = (event: ThreeEvent<PointerEvent>) => {
    if (event.button !== 0) return;
    const moved = Math.hypot(event.clientX - press.current.x, event.clientY - press.current.y);
    if (moved > DRAG_THRESHOLD_PX) return;

    const { x, z } = event.point;
    if (x < WORLD_BOUNDS.minX || x > WORLD_BOUNDS.maxX) return;
    if (z < WORLD_BOUNDS.minZ || z > WORLD_BOUNDS.maxZ) return;

    // R3F lets a click through objects that have no handlers, so walls would
    // not block it. Check with the physics colliders instead.
    const { origin, direction } = event.ray;
    const physicsRay = new rapier.Ray(origin, direction);
    const hit = world.castRay(physicsRay, event.distance, true);
    if (hit && hit.timeOfImpact < event.distance - OCCLUSION_TOLERANCE) return;

    useMoveTargetStore.getState().setTarget({ x, z });
  };

  return (
    <mesh rotation-x={-Math.PI / 2} onPointerDown={onPointerDown} onPointerUp={onPointerUp}>
      <planeGeometry args={[GROUND_SIZE, GROUND_SIZE]} />
      <meshBasicMaterial visible={false} />
    </mesh>
  );
}
