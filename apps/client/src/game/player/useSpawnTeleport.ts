import { useFrame } from "@react-three/fiber";
import { useRef, type RefObject } from "react";
import type { EcctrlHandle } from "ecctrl";
import { PLAYER_HEIGHT } from "@church/shared";
import { useMoveTargetStore } from "../../stores/moveTargetStore";
import { usePlayerStore, type SpawnPosition } from "../../stores/playerStore";

const ZERO_VELOCITY = { x: 0, y: 0, z: 0 };
const DEFAULT_FACING = { x: 0, y: 0, z: 0, w: 1 };

/**
 * Moves the capsule to the server-assigned spawn when `playerStore.spawn` changes, the same
 * way `useRespawn` teleports. The store is read in the frame loop (not subscribed), so a
 * change that lands before the body exists is still applied on the first frame it does.
 */
export function useSpawnTeleport(ecctrl: RefObject<EcctrlHandle | null>) {
  const appliedRef = useRef<SpawnPosition | null>(null);
  useFrame(() => {
    const handle = ecctrl.current;
    if (!handle) return;
    const spawn = usePlayerStore.getState().spawn;
    if (spawn === appliedRef.current) return;
    appliedRef.current = spawn;
    if (!spawn) return;
    useMoveTargetStore.getState().clearTarget();
    // The body origin is the capsule center, so lift it by half the height.
    handle.body.setTranslation({ x: spawn.x, y: spawn.y + PLAYER_HEIGHT / 2, z: spawn.z }, true);
    handle.body.setRotation(DEFAULT_FACING, true);
    handle.body.setLinvel(ZERO_VELOCITY, true);
    handle.body.setAngvel(ZERO_VELOCITY, true);
  });
}
