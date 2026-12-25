import { useFrame } from "@react-three/fiber";
import { useRef, type RefObject } from "react";
import type { EcctrlHandle } from "ecctrl";
import { PLAYER_HEIGHT } from "@church/shared";
import { notifyTeleportApplied } from "../../net/localPose";
import { useMoveTargetStore } from "../../stores/moveTargetStore";
import { usePlayerStore } from "../../stores/playerStore";

const ZERO_VELOCITY = { x: 0, y: 0, z: 0 };
// Reused: a yaw-only rotation, filled in per teleport.
const FACING = { x: 0, y: 0, z: 0, w: 1 };

/** Puts the body at a feet position and facing, at rest. Also used to seat the body (Player.tsx). */
export function teleportBody(
  handle: EcctrlHandle,
  position: { x: number; y: number; z: number },
  rotY: number,
) {
  useMoveTargetStore.getState().clearTarget();
  // The body origin is the capsule center, so lift it by half the height.
  handle.body.setTranslation(
    { x: position.x, y: position.y + PLAYER_HEIGHT / 2, z: position.z },
    true,
  );
  FACING.y = Math.sin(rotY / 2);
  FACING.w = Math.cos(rotY / 2);
  handle.body.setRotation(FACING, true);
  handle.body.setLinvel(ZERO_VELOCITY, true);
  handle.body.setAngvel(ZERO_VELOCITY, true);
}

/**
 * Moves the capsule when the store hands it a new pose: the server-assigned spawn
 * (`playerStore.spawn`) and a server `positionCorrection` (`playerStore.correction`). The
 * same teleport as `useRespawn`. The store is read in the frame loop (not subscribed), so a
 * change that lands before the body exists is still applied on the first frame it does.
 */
export function useSpawnTeleport(ecctrl: RefObject<EcctrlHandle | null>) {
  const appliedSpawn = useRef<unknown>(null);
  const appliedCorrection = useRef<unknown>(null);
  useFrame(() => {
    const handle = ecctrl.current;
    if (!handle) return;
    const { spawn, correction } = usePlayerStore.getState();
    if (spawn !== appliedSpawn.current) {
      appliedSpawn.current = spawn;
      if (spawn) {
        teleportBody(handle, spawn, 0);
        notifyTeleportApplied();
      }
    }
    if (correction !== appliedCorrection.current) {
      appliedCorrection.current = correction;
      if (correction) {
        teleportBody(handle, correction, correction.rotY);
        notifyTeleportApplied();
      }
    }
  });
}
