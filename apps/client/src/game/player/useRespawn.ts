import { useFrame } from "@react-three/fiber";
import type { RefObject } from "react";
import type { EcctrlHandle } from "ecctrl";
import { SPAWN_POINT, WORLD_BOUNDS } from "@church/shared";
import { notifyLocalTeleport, notifyTeleportApplied } from "../../net/localPose";
import { useMoveTargetStore } from "../../stores/moveTargetStore";
import { PLAYER_SPAWN_POSITION } from "./spawn";

// Safety net for physics edge cases (tunnelling, falling through the floor).
const MIN_Y = -10;

const ZERO_VELOCITY = { x: 0, y: 0, z: 0 };

/** Teleports the player back to the spawn point when they leave the world. */
export function useRespawn(ecctrl: RefObject<EcctrlHandle | null>) {
  useFrame(() => {
    const handle = ecctrl.current;
    if (!handle) return;
    // currPos is a reused vector owned by ecctrl, so nothing is allocated here.
    const { x, y, z } = handle.currPos;
    const outside =
      x < WORLD_BOUNDS.minX ||
      x > WORLD_BOUNDS.maxX ||
      z < WORLD_BOUNDS.minZ ||
      z > WORLD_BOUNDS.maxZ ||
      y < SPAWN_POINT.y + MIN_Y;
    if (!outside) return;
    useMoveTargetStore.getState().clearTarget();
    handle.body.setTranslation(PLAYER_SPAWN_POSITION, true);
    handle.body.setLinvel(ZERO_VELOCITY, true);
    handle.body.setAngvel(ZERO_VELOCITY, true);
    // Tell the sender: the jump back to spawn is flagged so the server does not read it as speed.
    notifyLocalTeleport();
    notifyTeleportApplied(); // The body is moved already.
  });
}
